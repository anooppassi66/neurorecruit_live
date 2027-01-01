const mongoose = require('mongoose');

// A recruiter signup waiting for the code emailed to them
const pendingRecruiterAccountSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true },
  otpHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true }
});

// Mongo removes the document automatically once expiresAt passes
pendingRecruiterAccountSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('PendingRecruiterAccount', pendingRecruiterAccountSchema);
