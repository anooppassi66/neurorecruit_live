const express = require('express');
const multer = require('multer');
const Profile = require('../models/Profile');
const auth = require('../middleware/auth');
const dotenv = require('dotenv');
dotenv.config();

const router = express.Router();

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

// Upload resume: send it to the recruiter talent pool and fill the profile with
// the fields the recruiter API read from it. The file itself is not kept here.
router.post('/resume', auth, uploadResume, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    const { originalname, mimetype, size } = req.file;
    const uploadDate = new Date();

    const api = await sendResumeToRecruiterApi(req.user, req.file, uploadDate);
    const noChanges = api?.data.code === 'NO_CHANGES';

    if (!api?.ok && !noChanges) {
      const message = RESUME_API_MESSAGES[api?.data.code];
      // Unreachable, down, or a setup problem
      if (!message) {
        if (api) console.error('Recruiter API resume upload failed:', api.status, api.data);
        return res.status(500).json({ message: RESUME_ERROR });
      }
      if (api.retryAfter) res.set('Retry-After', api.retryAfter);
      return res.status(api.status).json({ message, code: api.data.code });
    }

    // With no stored file, filename is the original name; the resume page shows the resume when it is set
    const resumeData = { filename: originalname, originalName: originalname, mimetype, size, uploadDate };

    const profileUpdate = { resume: resumeData };
    if (api.ok) applyProfileFill(profileUpdate, api.data);

    const profile = await Profile.findOneAndUpdate(
      { user: req.user._id },
      profileUpdate,
      { new: true, upsert: true }
    );

    const message = noChanges ? 'This resume is already on your profile.' : 'Resume uploaded and profile updated.';
    res.json({ message, profile });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete resume: remove it from the recruiter talent pool first, then from the profile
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

    const updated = await Profile.findOneAndUpdate(
      { user: req.user._id },
      { $unset: { resume: 1, resumeProfileId: 1 } },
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
