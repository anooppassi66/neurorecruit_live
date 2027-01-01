const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const prisma = require('../db');
const auth = require('../middleware/auth');
const mainApi = require('../main-api');

const router = express.Router();

// Technology categories for posts and users' preferred technologies.
// Keep in step with CATEGORIES in the frontend's lib/community.ts.
const CATEGORIES = [
  'AI & Machine Learning',
  'Neurotechnology & BCI',
  'Data Science & Analytics',
  'Web Development',
  'Mobile Development',
  'Cloud & DevOps',
  'Cybersecurity',
  'Blockchain & Web3',
  'IoT & Embedded Systems',
  'Robotics',
  'UI/UX Design',
  'Other',
];

// Uploaded files are kept on this service's disk and served from /uploads/community
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'community');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const PAGE_SIZE = 10;
const MAX_FILES = 4;
const MB = 1024 * 1024;
// Accepted types: [kind, extension, size limit]
const FILE_TYPES = {
  'image/jpeg': ['image', '.jpg', 10 * MB],
  'image/png': ['image', '.png', 10 * MB],
  'image/gif': ['image', '.gif', 10 * MB],
  'image/webp': ['image', '.webp', 10 * MB],
  'video/mp4': ['video', '.mp4', 100 * MB],
  'video/webm': ['video', '.webm', 100 * MB],
  'application/pdf': ['pdf', '.pdf', 20 * MB],
};
const SIZE_RULE = 'Images can be up to 10 MB, PDFs 20 MB and videos 100 MB.';

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + FILE_TYPES[file.mimetype][1]),
  }),
  limits: { fileSize: 100 * MB, files: MAX_FILES },
  fileFilter: (req, file, cb) => {
    if (FILE_TYPES[file.mimetype]) return cb(null, true);
    cb(Object.assign(new Error('Only images (JPG, PNG, GIF, WebP), videos (MP4, WebM) and PDFs can be attached.'), { status: 415 }));
  },
});

// Runs a multer middleware and turns its errors into JSON responses
const withUpload = (middleware) => (req, res, next) => middleware(req, res, (err) => {
  if (!err) return next();
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ message: `A file is too large. ${SIZE_RULE}` });
  if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ message: `You can attach up to ${MAX_FILES} files.` });
  }
  res.status(err.status || 400).json({ message: err.message });
});

const fileUrl = (file) => `/uploads/community/${file.filename}`;
const removeFiles = (files) => files.forEach((f) => fs.unlink(f.path, () => {}));
const removeStored = (urls) => urls.forEach((url) => fs.unlink(path.join(UPLOAD_DIR, path.basename(url)), () => {}));
// multer reads file names as latin1; turn them back into UTF-8
const originalName = (file) => Buffer.from(file.originalname, 'latin1').toString('utf8');

// Ids are UUIDs; anything else is not found
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
router.param('id', (req, res, next, id) => (UUID.test(id) ? next() : res.status(404).json({ message: 'Not found' })));

// The signed-in user's community profile, created on first use with their account name
const ensureProfile = (user) => prisma.communityProfile.upsert({
  where: { userId: user.id }, create: { userId: user.id, name: user.name }, update: {},
});

const profileView = (p) => ({
  id: p.id, name: p.name, headline: p.headline, bio: p.bio, expertise: p.expertise,
  location: p.location, website: p.website, avatar: p.avatar,
});

const postInclude = {
  author: { select: { id: true, userId: true, name: true, headline: true, avatar: true } },
  _count: { select: { comments: true } },
};

function postView(post, userId, { likes = 0, dislikes = 0, myReaction = null } = {}) {
  const { author } = post;
  return {
    id: post.id,
    category: post.category,
    text: post.text,
    attachments: post.attachments,
    author: { id: author.id, name: author.name, headline: author.headline, avatar: author.avatar },
    likes,
    dislikes,
    myReaction,
    commentCount: post._count.comments,
    isMine: author.userId === userId,
    createdAt: post.createdAt,
  };
}

// Like / dislike counts for some posts, and which one the user picked
async function reactionsFor(postIds, userId) {
  const [counts, mine] = await Promise.all([
    prisma.reaction.groupBy({ by: ['postId', 'type'], where: { postId: { in: postIds } }, _count: { _all: true } }),
    prisma.reaction.findMany({ where: { postId: { in: postIds }, userId } }),
  ]);
  const count = (postId, type) => counts.find((c) => c.postId === postId && c.type === type)?._count._all || 0;
  return (postId) => ({
    likes: count(postId, 'like'),
    dislikes: count(postId, 'dislike'),
    myReaction: mine.find((r) => r.postId === postId)?.type || null,
  });
}

const commentInclude = { user: { select: { name: true, profile: { select: { name: true } } } } };
const commentView = (c, userId) => ({
  id: c.id, text: c.text, parent: c.parentId, createdAt: c.createdAt,
  author: { id: c.userId, name: c.user.profile?.name || c.user.name }, // anyone with a community profile goes by its name
  isMine: c.userId === userId,
});

// ── Posts ─────────────────────────────────────────────

// PAGE_SIZE posts at a time. ?author=<profile id> lists one author's posts, newest first.
// The main feed shows posts in the user's preferred categories first, then the rest; each group newest first.
// Pass the returned nextCursor as ?cursor= to load the next page ("<group>_<createdAt>_<id>" of the last post shown).
router.get('/posts', auth, async (req, res) => {
  try {
    const base = {};
    if (req.query.author) {
      if (!UUID.test(req.query.author)) return res.status(404).json({ message: 'Not found' });
      base.authorId = req.query.author;
    }
    const me = await prisma.user.findUnique({ where: { id: req.user.id }, select: { preferredCategories: true } });
    const prefs = me?.preferredCategories || [];
    const groups = !base.authorId && prefs.length
      ? [{ ...base, category: { in: prefs } }, { ...base, category: { notIn: prefs } }]
      : [base];

    const [g, t, lastId] = String(req.query.cursor || '0').split('_');
    let group = Number(g) || 0;
    let after = t && UUID.test(lastId || '') && !isNaN(new Date(t)) ? { createdAt: new Date(t), id: lastId } : null;
    const posts = [];
    let nextCursor = null;
    for (; group < groups.length; group++, after = null) {
      const room = PAGE_SIZE - posts.length;
      const where = after
        ? { AND: [groups[group], { OR: [{ createdAt: { lt: after.createdAt } }, { createdAt: after.createdAt, id: { lt: after.id } }] }] }
        : groups[group];
      const found = await prisma.post.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: room + 1, include: postInclude });
      posts.push(...found.slice(0, room));
      if (found.length > room) {
        const last = posts[posts.length - 1];
        nextCursor = `${group}_${last.createdAt.toISOString()}_${last.id}`;
        break;
      }
      // This group is used up; the page is full, so the next page starts at the next group (if it has posts)
      if (posts.length === PAGE_SIZE) {
        if (group + 1 < groups.length && await prisma.post.findFirst({ where: groups[group + 1], select: { id: true } })) {
          nextCursor = String(group + 1);
        }
        break;
      }
    }

    const reactions = await reactionsFor(posts.map((p) => p.id), req.user.id);
    res.json({ posts: posts.map((p) => postView(p, req.user.id, reactions(p.id))), nextCursor });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/posts', auth, withUpload(upload.array('files', MAX_FILES)), async (req, res) => {
  const files = req.files || [];
  try {
    const text = String(req.body.text || '').trim();
    if (!text && !files.length) {
      return res.status(400).json({ message: 'Write something or attach a file.' });
    }
    const category = String(req.body.category || '');
    if (!CATEGORIES.includes(category)) {
      removeFiles(files);
      return res.status(400).json({ message: 'Choose a category for your post.' });
    }
    if (text.length > 5000) {
      removeFiles(files);
      return res.status(400).json({ message: 'Posts can be up to 5000 characters.' });
    }
    const tooBig = files.find((f) => f.size > FILE_TYPES[f.mimetype][2]);
    if (tooBig) {
      removeFiles(files);
      return res.status(400).json({ message: `${originalName(tooBig)} is too large. ${SIZE_RULE}` });
    }

    const profile = await ensureProfile(req.user);
    const post = await prisma.post.create({
      data: {
        authorId: profile.id,
        category,
        text,
        attachments: files.map((f) => ({ url: fileUrl(f), kind: FILE_TYPES[f.mimetype][0], name: originalName(f), size: f.size })),
      },
      include: postInclude,
    });
    res.status(201).json({ message: 'Post published', post: postView(post, req.user.id) });
  } catch (error) {
    removeFiles(files);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Deletes your post; its comments and reactions go with it
router.delete('/posts/:id', auth, async (req, res) => {
  try {
    const post = await prisma.post.findFirst({ where: { id: req.params.id, author: { userId: req.user.id } } });
    if (!post) return res.status(404).json({ message: 'Post not found or not yours' });
    await prisma.post.delete({ where: { id: post.id } });
    removeStored(post.attachments.map((a) => a.url));
    res.json({ message: 'Post deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Body: { reaction: 'like' | 'dislike' | null }. Liking replaces a dislike and vice versa.
router.put('/posts/:id/reaction', auth, async (req, res) => {
  try {
    const { reaction } = req.body;
    if (!['like', 'dislike', null].includes(reaction)) {
      return res.status(400).json({ message: 'Reaction must be like, dislike or null' });
    }
    const postId = req.params.id, userId = req.user.id;
    if (!(await prisma.post.findUnique({ where: { id: postId }, select: { id: true } }))) {
      return res.status(404).json({ message: 'Post not found' });
    }
    if (reaction) {
      await prisma.reaction.upsert({
        where: { postId_userId: { postId, userId } }, create: { postId, userId, type: reaction }, update: { type: reaction },
      });
    } else {
      await prisma.reaction.deleteMany({ where: { postId, userId } });
    }
    const { likes, dislikes } = (await reactionsFor([postId], userId))(postId);
    res.json({ likes, dislikes, myReaction: reaction });
  } catch (error) {
    if (error.code === 'P2003') return res.status(404).json({ message: 'Post not found' }); // deleted meanwhile
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ── Comments ──────────────────────────────────────────

router.get('/posts/:id/comments', auth, async (req, res) => {
  try {
    if (!(await prisma.post.findUnique({ where: { id: req.params.id }, select: { id: true } }))) {
      return res.status(404).json({ message: 'Post not found' });
    }
    const comments = await prisma.comment.findMany({
      where: { postId: req.params.id }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], include: commentInclude,
    });
    res.json({ comments: comments.map((c) => commentView(c, req.user.id)) });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Body: { text, parentId? }. A reply to a reply is attached to the top-level comment.
router.post('/posts/:id/comments', auth, async (req, res) => {
  try {
    const text = String(req.body.text || '').trim();
    if (!text) return res.status(400).json({ message: 'Comment cannot be empty' });
    if (text.length > 2000) return res.status(400).json({ message: 'Comments can be up to 2000 characters.' });
    if (!(await prisma.post.findUnique({ where: { id: req.params.id }, select: { id: true } }))) {
      return res.status(404).json({ message: 'Post not found' });
    }

    let parentId = null;
    if (req.body.parentId) {
      const target = UUID.test(String(req.body.parentId))
        && await prisma.comment.findFirst({ where: { id: req.body.parentId, postId: req.params.id } });
      if (!target) return res.status(404).json({ message: 'Comment not found' });
      parentId = target.parentId || target.id;
    }

    const comment = await prisma.comment.create({
      data: { postId: req.params.id, userId: req.user.id, parentId, text }, include: commentInclude,
    });
    res.status(201).json({ comment: commentView(comment, req.user.id) });
  } catch (error) {
    if (error.code === 'P2003') return res.status(404).json({ message: 'Post not found' }); // deleted meanwhile
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Deletes your comment and any replies to it
router.delete('/comments/:id', auth, async (req, res) => {
  try {
    const comment = await prisma.comment.findFirst({ where: { id: req.params.id, userId: req.user.id } });
    if (!comment) return res.status(404).json({ message: 'Comment not found or not yours' });
    const { count } = await prisma.comment.deleteMany({ where: { OR: [{ id: comment.id }, { parentId: comment.id }] } });
    res.json({ deleted: count });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ── Preferred technologies (any signed-in user) ───────

router.get('/preferences', auth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { preferredCategories: true } });
    res.json({ categories: user?.preferredCategories || [] });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Body: { categories: [...] } from CATEGORIES; posts in these categories come first in the feed
router.put('/preferences', auth, async (req, res) => {
  try {
    const categories = req.body.categories;
    if (!Array.isArray(categories) || categories.some((c) => !CATEGORIES.includes(c))) {
      return res.status(400).json({ message: 'Choose technologies from the list.' });
    }
    const preferredCategories = [...new Set(categories)];
    await prisma.user.update({ where: { id: req.user.id }, data: { preferredCategories } });
    res.json({ message: 'Preferences saved', categories: preferredCategories });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ── Profiles & follows ────────────────────────────────

router.get('/profiles/me', auth, async (req, res) => {
  try {
    res.json({ profile: profileView(await ensureProfile(req.user)) });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Links without a scheme get https://, which also keeps anything else (e.g. javascript:) out of hrefs
const asLink = (value) => {
  const v = String(value || '').trim();
  return !v || /^https?:\/\//i.test(v) ? v : `https://${v}`;
};

// Multipart: name, headline, bio, expertise (comma-separated), location, website, avatar (image file)
router.put('/profiles/me', auth, withUpload(upload.single('avatar')), async (req, res) => {
  const file = req.file;
  try {
    if (file && (FILE_TYPES[file.mimetype][0] !== 'image' || file.size > FILE_TYPES[file.mimetype][2])) {
      removeFiles([file]);
      return res.status(400).json({ message: 'Profile photo must be a JPG, PNG, GIF or WebP image up to 10 MB.' });
    }
    const name = String(req.body.name || '').trim();
    if (!name) {
      if (file) removeFiles([file]);
      return res.status(400).json({ message: 'Name is required' });
    }

    const { avatar: oldAvatar } = await ensureProfile(req.user);
    const profile = await prisma.communityProfile.update({
      where: { userId: req.user.id },
      data: {
        name,
        headline: String(req.body.headline || '').trim(),
        bio: String(req.body.bio || '').trim(),
        location: String(req.body.location || '').trim(),
        expertise: [...new Set(String(req.body.expertise || '').split(',').map((s) => s.trim()).filter(Boolean))].slice(0, 20),
        website: asLink(req.body.website),
        ...(file ? { avatar: fileUrl(file) } : {}),
      },
    });
    if (file && oldAvatar) removeStored([oldAvatar]);

    // Keep the account name on the main server in step, so the header shows it after the next sign-in
    let user = null;
    try {
      const response = await mainApi('/api/auth/me', req.header('Authorization'), { method: 'PUT', body: JSON.stringify({ name }) });
      if (response.ok) user = (await response.json()).user;
    } catch { /* the profile is saved; the account name catches up on the next rename */ }

    res.json({ message: 'Profile updated', profile: profileView(profile), user });
  } catch (error) {
    if (file) removeFiles([file]);
    if (error.code === 'P2000') return res.status(400).json({ message: 'Please check the profile fields and try again.' }); // value too long
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/profiles/:id', auth, async (req, res) => {
  try {
    const profileId = req.params.id;
    const profile = await prisma.communityProfile.findUnique({ where: { id: profileId } });
    if (!profile) return res.status(404).json({ message: 'Profile not found' });
    const [followers, following, posts, isFollowing] = await Promise.all([
      prisma.follow.count({ where: { profileId } }),
      prisma.follow.count({ where: { followerId: profile.userId } }),
      prisma.post.count({ where: { authorId: profileId } }),
      prisma.follow.findUnique({ where: { followerId_profileId: { followerId: req.user.id, profileId } } }),
    ]);
    res.json({
      profile: { ...profileView(profile), followers, following, posts, isFollowing: Boolean(isFollowing), isMe: profile.userId === req.user.id },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/profiles/:id/follow', auth, async (req, res) => {
  try {
    const profileId = req.params.id, followerId = req.user.id;
    const profile = await prisma.communityProfile.findUnique({ where: { id: profileId } });
    if (!profile) return res.status(404).json({ message: 'Profile not found' });
    if (profile.userId === followerId) return res.status(400).json({ message: 'You cannot follow yourself' });
    await prisma.follow.upsert({
      where: { followerId_profileId: { followerId, profileId } }, create: { followerId, profileId }, update: {},
    });
    res.json({ isFollowing: true, followers: await prisma.follow.count({ where: { profileId } }) });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.delete('/profiles/:id/follow', auth, async (req, res) => {
  try {
    const profileId = req.params.id;
    await prisma.follow.deleteMany({ where: { followerId: req.user.id, profileId } });
    res.json({ isFollowing: false, followers: await prisma.follow.count({ where: { profileId } }) });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ── Account ───────────────────────────────────────────

// Deletes everything the user has here: their profile, posts (with files, comments and reactions),
// comments (with replies), reactions and follows. The main server calls this when the user deletes their account.
router.delete('/account', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const profile = await prisma.communityProfile.findUnique({ where: { userId }, include: { posts: { select: { attachments: true } } } });
    await prisma.$transaction([
      prisma.comment.deleteMany({ where: { userId } }),
      prisma.reaction.deleteMany({ where: { userId } }),
      prisma.follow.deleteMany({ where: { followerId: userId } }),
      prisma.communityProfile.deleteMany({ where: { userId } }), // its posts and followers go with it
      prisma.user.deleteMany({ where: { id: userId } }),
    ]);
    if (profile) {
      removeStored([...profile.posts.flatMap((p) => p.attachments.map((a) => a.url)), ...(profile.avatar ? [profile.avatar] : [])]);
    }
    auth.forgetUser(userId);
    res.json({ message: 'Community data deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
