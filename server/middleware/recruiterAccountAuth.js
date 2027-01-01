const jwt = require('jsonwebtoken');
const RecruiterAccount = require('../models/RecruiterAccount');

// Signs in a recruiter with an account here (/api/recruiter-accounts). Sets req.recruiter to their account.
const recruiterAccountAuth = async (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ message: 'No token provided' });

  try {
    const { recruiterAccountId } = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
    const account = recruiterAccountId && await RecruiterAccount.findById(recruiterAccountId);
    if (!account) return res.status(401).json({ message: 'Please sign in again' });
    req.recruiter = account;
    next();
  } catch {
    res.status(401).json({ message: 'Please sign in again' });
  }
};

module.exports = recruiterAccountAuth;
