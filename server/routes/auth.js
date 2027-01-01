const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Profile = require('../models/Profile');
const PasswordReset = require('../models/PasswordReset');
const PendingRegistration = require('../models/PendingRegistration');
const auth = require('../middleware/auth');
const { sendOtpEmail, sendRegistrationOtpEmail } = require('../utils/mailer');
const { deleteCandidateResume } = require('../utils/recruiter');

const router = express.Router();

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

// Register — step 1: stage the signup and email a 6-digit verification code
router.post('/register', async (req, res) => {
  try {
    const { name, password } = req.body;
    const email = String(req.body.email || '').toLowerCase().trim();
    const role = req.body.role === 'community' ? 'community' : 'jobseeker';

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const otpHash = await bcrypt.hash(otp, 10);

    // One live signup per email — a new request invalidates the previous one
    await PendingRegistration.findOneAndUpdate(
      { email },
      { name, email, passwordHash, role, otpHash, attempts: 0, expiresAt: new Date(Date.now() + OTP_TTL_MS) },
      { upsert: true, new: true }
    );

    await sendRegistrationOtpEmail(email, otp);

    res.json({ message: 'Verification code sent to your email' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Register — step 2: verify the code, create the user, and log them in
router.post('/register/verify-otp', async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const { otp } = req.body;

    const record = await PendingRegistration.findOne({ email });
    if (!record || record.expiresAt < new Date()) {
      return res.status(400).json({ message: 'Verification code expired. Please register again' });
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      await PendingRegistration.deleteOne({ _id: record._id });
      return res.status(429).json({ message: 'Too many attempts. Please register again' });
    }

    const isMatch = await bcrypt.compare(String(otp || ''), record.otpHash);
    if (!isMatch) {
      record.attempts += 1;
      await record.save();
      return res.status(400).json({ message: 'Invalid verification code' });
    }

    // Someone else may have registered this email while the code was pending
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      await PendingRegistration.deleteOne({ _id: record._id });
      return res.status(400).json({ message: 'User already exists' });
    }

    // Insert directly with the already-hashed password — the User model's
    // pre-save hook would otherwise hash it a second time on a new document.
    const inserted = await User.collection.insertOne({
      name: record.name,
      email: record.email,
      password: record.passwordHash,
      availability: 1,
      role: record.role || 'jobseeker',
      createdAt: new Date()
    });
    const savedUser = await User.findById(inserted.insertedId);

    // Community members get their community profile from the community service on first use
    if (savedUser.role !== 'community') {
      const profile = new Profile({ user: savedUser._id, fullName: savedUser.name, email: savedUser.email });
      await profile.save();
    }

    await PendingRegistration.deleteOne({ _id: record._id });

    const token = jwt.sign(
      { userId: savedUser._id },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'Email verified successfully',
      token,
      user: { id: savedUser._id, name: savedUser.name, email: savedUser.email, availability: savedUser.availability, role: savedUser.role }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Generate token
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: { id: user._id, name: user.name, email: user.email, availability: user.availability, role: user.role }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get current user
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        availability: user.availability,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Change the signed-in user's name (the community service calls this when a member renames their profile)
router.put('/me', auth, async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) {
      return res.status(400).json({ message: 'Name is required' });
    }
    const user = await User.findByIdAndUpdate(req.user._id, { name }, { new: true });
    res.json({
      user: { id: user._id, name: user.name, email: user.email, availability: user.availability, role: user.role }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Change password: the user confirms their current one
router.put('/password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!(await req.user.comparePassword(String(currentPassword || '')))) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    req.user.password = String(newPassword);
    await req.user.save();
    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete account: the user confirms with their password. Their resume leaves the recruiter talent pool and
// the community service deletes their Technology Community data first; if either fails the account stays,
// so they can try again.
router.delete('/me', auth, async (req, res) => {
  try {
    if (!(await req.user.comparePassword(String(req.body.password || '')))) {
      return res.status(400).json({ message: 'Password is incorrect' });
    }
    const userId = req.user._id;
    const profile = await Profile.findOne({ user: userId });
    if ((profile?.resume?.filename || profile?.resumeProfileId) && !(await deleteCandidateResume(userId))) {
      return res.status(502).json({ message: "We couldn't remove your resume right now. Please try again later." });
    }
    try {
      const communityApi = process.env.COMMUNITY_API_URL || 'http://localhost:5002';
      const response = await fetch(`${communityApi}/api/community/account`, {
        method: 'DELETE',
        headers: { Authorization: req.header('Authorization') },
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error(`status ${response.status}`);
    } catch (err) {
      console.error('Community service account delete failed:', err.message);
      return res.status(502).json({ message: "We couldn't delete your Technology Community posts right now. Please try again later." });
    }
    await Profile.deleteMany({ user: userId });
    await User.deleteOne({ _id: userId });
    res.json({ message: 'Your account has been deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update availability
router.put('/availability', auth, async (req, res) => {
  try {
    const { availability } = req.body;
    
    // ensure availability is a number (0 or 1)
    const validAvailability = availability === 1 ? 1 : 0;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { availability: validAvailability },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      message: 'Availability updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        availability: user.availability
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Forgot password — step 1: email the user a 6-digit OTP
router.post('/forgot-password', async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email' });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const otpHash = await bcrypt.hash(otp, 10);

    // One live OTP per email — a new request invalidates the previous one
    await PasswordReset.findOneAndUpdate(
      { email },
      { email, otpHash, attempts: 0, expiresAt: new Date(Date.now() + OTP_TTL_MS) },
      { upsert: true, new: true }
    );

    await sendOtpEmail(email, otp);

    res.json({ message: 'OTP sent to your email' });
  } catch (error) {
    res.status(500).json({ message: 'Could not send OTP', error: error.message });
  }
});

// Forgot password — step 2: verify the OTP, hand back a short-lived reset token
router.post('/verify-otp', async (req, res) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const { otp } = req.body;

    const record = await PasswordReset.findOne({ email });
    if (!record || record.expiresAt < new Date()) {
      return res.status(400).json({ message: 'OTP expired. Please request a new one' });
    }

    if (record.attempts >= MAX_OTP_ATTEMPTS) {
      await PasswordReset.deleteOne({ _id: record._id });
      return res.status(429).json({ message: 'Too many attempts. Please request a new OTP' });
    }

    const isMatch = await bcrypt.compare(String(otp || ''), record.otpHash);
    if (!isMatch) {
      record.attempts += 1;
      await record.save();
      return res.status(400).json({ message: 'Invalid OTP' });
    }

    const resetToken = jwt.sign(
      { email, purpose: 'password_reset' },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '10m' }
    );

    res.json({ message: 'OTP verified', resetToken });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Forgot password — step 3: set the new password
router.post('/reset-password', async (req, res) => {
  try {
    const { resetToken, password } = req.body;

    if (!password || String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    let decoded;
    try {
      decoded = jwt.verify(resetToken, process.env.JWT_SECRET || 'your-secret-key');
    } catch {
      return res.status(400).json({ message: 'Reset session expired. Please start again' });
    }

    if (decoded.purpose !== 'password_reset') {
      return res.status(400).json({ message: 'Invalid reset token' });
    }

    // The OTP record must still exist — it is consumed on success
    const record = await PasswordReset.findOne({ email: decoded.email });
    if (!record) {
      return res.status(400).json({ message: 'Reset session expired. Please start again' });
    }

    const user = await User.findOne({ email: decoded.email });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.password = password;
    await user.save();
    await PasswordReset.deleteOne({ _id: record._id });

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;