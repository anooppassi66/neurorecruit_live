const mongoose = require('mongoose');

// Recruiters who create an account on /recruiter-tool. (recruit.neurocruit.ai recruiters use /api/recruiter
// and the Recruiter model instead.)
const recruiterAccountSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  // Shown on their job posts
  contactEmail: { type: String, lowercase: true, trim: true, default: '' },
  contactPhone: { type: String, trim: true, default: '' },
  // Forgot-password code (POST /api/recruiter-accounts/forgot-password); cleared once the new password is set
  resetOtpHash: String,
  resetAttempts: { type: Number, default: 0 },
  resetExpiresAt: Date,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('RecruiterAccount', recruiterAccountSchema);
