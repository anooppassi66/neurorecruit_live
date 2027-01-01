// Recruiter accounts for /recruiter-tool: signup with an emailed code, login, password reset, contact details,
// job posts and account deletion.
// These recruiters live in our MongoDB (RecruiterAccount). The /api/recruiter routes, used by
// recruit.neurocruit.ai recruiters and a third-party site, are separate and unchanged.
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const RecruiterAccount = require('../models/RecruiterAccount');
const PendingRecruiterAccount = require('../models/PendingRecruiterAccount');
const Job = require('../models/Job');
const recruiterAccountAuth = require('../middleware/recruiterAccountAuth');
const { sendOtpEmail, sendRegistrationOtpEmail } = require('../utils/mailer');

const router = express.Router();

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const signIn = (account) => ({
  token: jwt.sign({ recruiterAccountId: account._id }, process.env.JWT_SECRET || 'your-secret-key', { expiresIn: '7d' }),
  recruiter: recruiterView(account)
});

const recruiterView = (account) => ({
  id: account._id,
  name: account.name,
  email: account.email,
  contactEmail: account.contactEmail || '',
  contactPhone: account.contactPhone || ''
});

const skillList = (skills) => (Array.isArray(skills) ? skills : String(skills || '').split(',').map(s => s.trim()).filter(Boolean));

// Signup — step 1: email a 6-digit code
router.post('/register', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');
    if (!name || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: 'Enter your name and a valid email address' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    if (await RecruiterAccount.exists({ email })) {
      return res.status(400).json({ message: 'An account with this email already exists. Please sign in.' });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    // One live signup per email: a new request replaces the previous one
    await PendingRecruiterAccount.findOneAndUpdate(
      { email },
      { name, email, passwordHash: await bcrypt.hash(password, 10), otpHash: await bcrypt.hash(otp, 10), attempts: 0, expiresAt: new Date(Date.now() + OTP_TTL_MS) },
      { upsert: true }
    );
    await sendRegistrationOtpEmail(email, otp);

    res.json({ message: 'Verification code sent to your email' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Signup — step 2: check the code, create the account, and sign in
router.post('/register/verify-otp', async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const record = await PendingRecruiterAccount.findOne({ email });
    if (!record || record.expiresAt < new Date()) {
      return res.status(400).json({ message: 'Verification code expired. Please sign up again' });
    }
    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      await PendingRecruiterAccount.deleteOne({ _id: record._id });
      return res.status(429).json({ message: 'Too many attempts. Please sign up again' });
    }
    if (!(await bcrypt.compare(String(req.body.otp || ''), record.otpHash))) {
      record.attempts += 1;
      await record.save();
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    let account;
    try {
      account = await RecruiterAccount.create({ name: record.name, email: record.email, passwordHash: record.passwordHash });
    } catch (error) {
      // Someone else created an account with this email while the code was pending
      if (error.code !== 11000) throw error;
      await PendingRecruiterAccount.deleteOne({ _id: record._id });
      return res.status(400).json({ message: 'An account with this email already exists. Please sign in.' });
    }
    await PendingRecruiterAccount.deleteOne({ _id: record._id });

    res.status(201).json({ message: 'Email verified successfully', ...signIn(account) });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const account = await RecruiterAccount.findOne({ email });
    if (!account || !(await bcrypt.compare(String(req.body.password || ''), account.passwordHash))) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }
    res.json(signIn(account));
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Forgot password — step 1: email a 6-digit code
router.post('/forgot-password', async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const account = await RecruiterAccount.findOne({ email });
    if (!account) {
      return res.status(404).json({ message: 'No account found with this email' });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    // One live code per account: a new request replaces the previous one
    account.resetOtpHash = await bcrypt.hash(otp, 10);
    account.resetAttempts = 0;
    account.resetExpiresAt = new Date(Date.now() + OTP_TTL_MS);
    await account.save();
    await sendOtpEmail(email, otp);

    res.json({ message: 'Password reset code sent to your email' });
  } catch (error) {
    res.status(500).json({ message: 'Could not send the code', error: error.message });
  }
});

// Forgot password — step 2: check the code, hand back a 10-minute reset token
router.post('/forgot-password/verify-otp', async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const account = await RecruiterAccount.findOne({ email });
    if (!account?.resetOtpHash || account.resetExpiresAt < new Date()) {
      return res.status(400).json({ message: 'Code expired. Please request a new one' });
    }
    if (account.resetAttempts >= MAX_OTP_ATTEMPTS) {
      account.resetOtpHash = undefined;
      await account.save();
      return res.status(429).json({ message: 'Too many attempts. Please request a new code' });
    }
    if (!(await bcrypt.compare(String(req.body.otp || ''), account.resetOtpHash))) {
      account.resetAttempts += 1;
      await account.save();
      return res.status(400).json({ message: 'Invalid code' });
    }

    // Not a sign-in token: it has no recruiterAccountId, and job seeker resets need purpose 'password_reset'
    const resetToken = jwt.sign(
      { email, purpose: 'recruiter_password_reset' },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '10m' }
    );
    res.json({ message: 'Code verified', resetToken });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Forgot password — step 3: set the new password
router.post('/reset-password', async (req, res) => {
  try {
    const password = String(req.body.password || '');
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    let decoded;
    try {
      decoded = jwt.verify(String(req.body.resetToken || ''), process.env.JWT_SECRET || 'your-secret-key');
    } catch {
      return res.status(400).json({ message: 'Reset session expired. Please start again' });
    }
    if (decoded.purpose !== 'recruiter_password_reset') {
      return res.status(400).json({ message: 'Invalid reset token' });
    }

    // The code is used up once the password is set, so a reset token works only once
    const account = await RecruiterAccount.findOne({ email: decoded.email });
    if (!account?.resetOtpHash) {
      return res.status(400).json({ message: 'Reset session expired. Please start again' });
    }
    account.passwordHash = await bcrypt.hash(password, 10);
    account.resetOtpHash = undefined;
    account.resetExpiresAt = undefined;
    account.resetAttempts = 0;
    await account.save();

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.get('/me', recruiterAccountAuth, (req, res) => {
  res.json({ recruiter: recruiterView(req.recruiter) });
});

// Delete the account and all of its job posts
router.delete('/me', recruiterAccountAuth, async (req, res) => {
  try {
    if (!(await bcrypt.compare(String(req.body.password || ''), req.recruiter.passwordHash))) {
      return res.status(400).json({ message: 'Password is incorrect' });
    }
    // Jobs first: if this fails, the account is still there to try again
    await Job.deleteMany({ recruiterId: String(req.recruiter._id) });
    await RecruiterAccount.deleteOne({ _id: req.recruiter._id });
    res.json({ message: 'Account deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Contact details shown on job posts created from now on
router.put('/contact', recruiterAccountAuth, async (req, res) => {
  try {
    const { contactEmail, contactPhone } = req.body;
    req.recruiter.contactEmail = String(contactEmail || '');
    req.recruiter.contactPhone = String(contactPhone || '');
    await req.recruiter.save();
    res.json({
      message: 'Contact details updated',
      recruiter: { contactEmail: req.recruiter.contactEmail, contactPhone: req.recruiter.contactPhone }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ── Job posts (the same Job collection the job seeker pages search) ──

router.get('/jobs', recruiterAccountAuth, async (req, res) => {
  try {
    res.json(await Job.find({ recruiterId: String(req.recruiter._id) }).sort({ createdAt: -1 }));
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.post('/jobs', recruiterAccountAuth, async (req, res) => {
  try {
    const { title, description, skills, city, hourlyRate } = req.body;
    if (!title || !description) {
      return res.status(400).json({ message: 'title and description are required' });
    }
    const job = await Job.create({
      recruiterId: String(req.recruiter._id),
      recruiterName: req.recruiter.name,
      recruiterEmail: req.recruiter.email,
      title,
      description,
      skills: skillList(skills),
      city: city || '',
      hourlyRate: hourlyRate || '',
      contactEmail: req.recruiter.contactEmail,
      contactPhone: req.recruiter.contactPhone
    });
    res.status(201).json({ message: 'Job created', job });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.put('/jobs/:id', recruiterAccountAuth, async (req, res) => {
  try {
    const { title, description, skills, city, hourlyRate } = req.body;
    if (!title || !description) {
      return res.status(400).json({ message: 'title and description are required' });
    }
    const job = await Job.findOneAndUpdate(
      { _id: req.params.id, recruiterId: String(req.recruiter._id) },
      { title, description, skills: skillList(skills), city: city || '', hourlyRate: hourlyRate || '', recruiterName: req.recruiter.name, recruiterEmail: req.recruiter.email, updatedAt: new Date() },
      { new: true }
    );
    if (!job) return res.status(404).json({ message: 'Job not found or not yours' });
    res.json({ message: 'Job updated', job });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ message: 'Job not found or not yours' });
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

router.delete('/jobs/:id', recruiterAccountAuth, async (req, res) => {
  try {
    const job = await Job.findOneAndDelete({ _id: req.params.id, recruiterId: String(req.recruiter._id) });
    if (!job) return res.status(404).json({ message: 'Job not found or not yours' });
    res.json({ message: 'Job deleted' });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ message: 'Job not found or not yours' });
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
