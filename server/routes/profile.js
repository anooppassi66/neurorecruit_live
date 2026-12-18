const express = require('express');
const multer = require('multer');
const path = require('path');
const Profile = require('../models/Profile');
const auth = require('../middleware/auth');
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

// No explicit access keys: the SDK resolves credentials from the default provider chain
// (IAM role on EC2/ECS/Lambda, or the shared AWS profile locally).
const awsConfig = {
  region: process.env.AWS_REGION || 'us-east-1',
};

const s3 = new S3Client(awsConfig);

const RECRUITER_API = process.env.RECRUITER_API_URL || 'https://recruit.neurocruit.ai/api/internal';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error('Only PDF, DOC, DOCX allowed'));
  }
});

// What to show the candidate for each recruiter API error code. Other codes are
// bugs or setup problems: log them and show RESUME_ERROR.
const RESUME_API_MESSAGES = {
  NEEDS_REVIEW: 'We found an existing profile with these details. Our team will review it.',
  OWNED_BY_OTHER_CANDIDATE: 'This resume is linked to another account. Contact support.',
  CONCURRENT_UPLOAD: 'An upload is already in progress. Please try again.',
  UNSUPPORTED_FILE: 'Please upload a PDF, DOCX or DOC file.',
  LIMIT_FILE_SIZE: 'The file must be 10 MB or smaller.',
  NO_TEXT: "We couldn't read this file. Is it a scanned image? Try a text PDF.",
  MISSING_FIELDS: 'Your resume needs your name and an email or phone number.',
  RATE_LIMITED: 'Too many uploads. Please try again in a few minutes.'
};
const RESUME_ERROR = 'Something went wrong. Please try again later.';

// Run multer here so a file it refuses gets the same messages as the recruiter API's
const uploadResume = (req, res, next) => upload.single('resume')(req, res, err => {
  if (!err) return next();
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: RESUME_API_MESSAGES.LIMIT_FILE_SIZE, code: err.code });
  }
  if (err instanceof multer.MulterError) return res.status(400).json({ message: RESUME_ERROR });
  res.status(415).json({ message: RESUME_API_MESSAGES.UNSUPPORTED_FILE, code: 'UNSUPPORTED_FILE' });
});

// Send a resume to the recruiter talent pool.
// Returns { ok, status, data, retryAfter }, or null when the API can't be reached.
async function sendResumeToRecruiterApi(user, { buffer, mimetype, originalname }, consentAt) {
  const form = new FormData();
  form.append('resume', new Blob([buffer], { type: mimetype }), originalname);
  form.append('candidateUserId', String(user._id));
  form.append('accountEmail', user.email);
  form.append('consentAt', consentAt.toISOString());

  try {
    const apiRes = await fetch(`${RECRUITER_API}/candidate-resumes`, {
      method: 'POST',
      headers: { 'X-Service-Key': process.env.CANDIDATE_APP_SERVICE_KEY },
      body: form
    });
    const data = await apiRes.json().catch(() => ({}));
    return { ok: apiRes.ok, status: apiRes.status, data, retryAfter: apiRes.headers.get('retry-after') };
  } catch (err) {
    console.error('Recruiter API unreachable:', err.message);
    return null;
  }
}

// Down means unreachable, or a 5xx that is not a setup problem: keep the file and send it later
function isRecruiterApiDown(api) {
  return !api || (api.status >= 500 && api.data.code !== 'SERVICE_KEY_NOT_CONFIGURED');
}

// Copy the API's profileFill onto a profile update. Empty values are skipped so
// they don't wipe what the candidate already entered.
function applyProfileFill(update, { profileFill, profileId }) {
  for (const [field, val] of Object.entries(profileFill || {})) {
    if (val === null || val === undefined || val === '') continue;
    if (Array.isArray(val) && val.length === 0) continue;
    update[field] = val;
  }
  update.resumeProfileId = profileId;
}

// Send the resumes that were saved while the recruiter API was down
async function retryPendingResumes() {
  const pending = await Profile.find({ resumeSyncPending: true, 'resume.filename': { $exists: true } })
    .populate('user')
    .limit(20);

  for (const profile of pending) {
    if (!profile.user) continue;
    const { filename, mimetype, originalName, uploadDate } = profile.resume;

    const object = await s3.send(new GetObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET || 'neuro-resumes',
      Key: filename
    }));
    const buffer = Buffer.from(await object.Body.transformToByteArray());

    const api = await sendResumeToRecruiterApi(
      profile.user, { buffer, mimetype, originalname: originalName }, uploadDate
    );
    const code = api?.data.code;
    const final = api && (api.ok || code === 'NO_CHANGES' ||
      (RESUME_API_MESSAGES[code] && code !== 'CONCURRENT_UPLOAD' && code !== 'RATE_LIMITED'));
    if (!final) {
      // Down, busy or misconfigured: stop and try again next round
      if (api) console.error('Pending resume retry stopped:', api.status, api.data);
      return;
    }
    if (!api.ok && code !== 'NO_CHANGES') {
      console.error(`Pending resume for user ${profile.user._id} was refused:`, api.status, api.data);
    }

    const update = { resumeSyncPending: false };
    if (api.ok) applyProfileFill(update, api.data);
    // Match the file, so a newer upload or a delete in the meantime is left alone
    await Profile.updateOne({ _id: profile._id, 'resume.filename': filename }, update);
  }
}

setInterval(() => {
  retryPendingResumes().catch(err => console.error('Pending resume retry failed:', err.message));
}, 10 * 60 * 1000);

// Get user profile
router.get('/', auth, async (req, res) => {
  try {
    const profile = await Profile.findOne({ user: req.user._id });
    if (!profile) return res.status(404).json({ message: 'Profile not found' });
    res.json(profile);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update user profile
router.put('/', auth, async (req, res) => {
  try {
    const updateData = { ...req.body };
    delete updateData.user;
    const profile = await Profile.findOneAndUpdate(
      { user: req.user._id },
      updateData,
      { new: true, upsert: true, runValidators: true }
    );
    res.json({ message: 'Profile updated successfully', profile });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Upload resume: send it to the recruiter talent pool, keep the file in S3,
// and fill the profile with the fields the recruiter API read from it
router.post('/resume', auth, uploadResume, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    const { buffer, originalname, mimetype, size } = req.file;
    const uploadDate = new Date();

    const api = await sendResumeToRecruiterApi(req.user, req.file, uploadDate);
    const apiDown = isRecruiterApiDown(api);
    const noChanges = api?.data.code === 'NO_CHANGES';

    if (!apiDown && !api.ok && !noChanges) {
      const message = RESUME_API_MESSAGES[api.data.code];
      if (!message) {
        console.error('Recruiter API resume upload failed:', api.status, api.data);
        return res.status(500).json({ message: RESUME_ERROR });
      }
      if (api.retryAfter) res.set('Retry-After', api.retryAfter);
      return res.status(api.status).json({ message, code: api.data.code });
    }

    const key = `resumes/${req.user._id}-${Date.now()}${path.extname(originalname)}`;

    // Upload to S3
    await s3.send(new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET || 'neuro-resumes',
      Key: key,
      Body: buffer,
      ContentType: mimetype
    }));

    const region = process.env.AWS_REGION || 'us-east-1';
    const bucket = process.env.AWS_S3_BUCKET || 'neuro-resumes';
    const url = `https://${bucket}.s3.${region}.amazonaws.com/${key}`;

    const resumeData = { filename: key, url, originalName: originalname, mimetype, size, uploadDate };

    // While the API is down, retryPendingResumes sends the file later
    const profileUpdate = { resume: resumeData, resumeSyncPending: apiDown };
    if (api?.ok) applyProfileFill(profileUpdate, api.data);

    const profile = await Profile.findOneAndUpdate(
      { user: req.user._id },
      profileUpdate,
      { new: true, upsert: true }
    );

    let message = 'Resume uploaded and profile updated.';
    if (noChanges) message = 'This resume is already on your profile.';
    if (apiDown) message = "Resume uploaded. We'll fill in your profile from it shortly.";
    res.json({ message, profile });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete resume: remove it from the recruiter talent pool first, then from S3 and the profile
router.delete('/resume', auth, async (req, res) => {
  try {
    const apiRes = await fetch(`${RECRUITER_API}/candidate-resumes/${req.user._id}`, {
      method: 'DELETE',
      headers: { 'X-Service-Key': process.env.CANDIDATE_APP_SERVICE_KEY }
    });
    const apiData = await apiRes.json().catch(() => ({}));
    // NOT_FOUND: no resume was linked to this candidate, so there is nothing to remove there
    if (!apiRes.ok && apiData.code !== 'NOT_FOUND') {
      console.error('Recruiter API resume delete failed:', apiRes.status, apiData);
      return res.status(500).json({ message: RESUME_ERROR });
    }

    const profile = await Profile.findOne({ user: req.user._id });
    if (profile?.resume?.filename) {
      try {
        await s3.send(new DeleteObjectCommand({
          Bucket: process.env.AWS_S3_BUCKET || 'neuro-resumes',
          Key: profile.resume.filename
        }));
      } catch (err) {
        console.error('S3 delete failed:', err.message);
      }
    }
    const updated = await Profile.findOneAndUpdate(
      { user: req.user._id },
      { $unset: { resume: 1, resumeProfileId: 1, resumeSyncPending: 1 } },
      { new: true }
    );
    res.json({ message: 'Resume deleted successfully', profile: updated });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/privacy-policy', (req, res) => {
  res.json({ data: '<h1>Privacy Policy</h1>' });
});

router.get('/terms-conditions', (req, res) => {
  res.json({ data: '<h1>Terms & Conditions</h1>' });
});

module.exports = router;
