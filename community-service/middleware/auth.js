const prisma = require('../db');
const mainApi = require('../main-api');

const CACHE_MS = 5 * 60 * 1000;
const cache = new Map(); // token → { user, expires }

// When a JWT expires (ms), read without checking it (the main server checks it), so the cache never outlives it
const expiryOf = (token) => {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).exp * 1000 || Infinity;
  } catch {
    return Infinity;
  }
};

// Signs the request in with the main Neurocruit server: the same Bearer token, checked by its /api/auth/me.
// Sets req.user = { id, name, role }. Answers are cached for 5 minutes per token.
async function auth(req, res, next) {
  const authorization = req.header('Authorization') || '';
  const token = authorization.replace('Bearer ', '');
  if (!token) return res.status(401).json({ message: 'No token provided' });

  const hit = cache.get(token);
  if (hit && hit.expires > Date.now()) {
    req.user = hit.user;
    return next();
  }

  let response;
  try {
    response = await mainApi('/api/auth/me', authorization);
  } catch {
    return res.status(503).json({ message: 'Sign-in is unavailable right now. Please try again.' });
  }
  if (response.status === 401 || response.status === 404) return res.status(401).json({ message: 'Invalid token' });
  if (!response.ok) return res.status(503).json({ message: 'Sign-in is unavailable right now. Please try again.' });

  try {
    const { user: account } = await response.json();
    const user = { id: String(account.id), name: account.name, role: account.role === 'community' ? 'community' : 'jobseeker' };
    await prisma.user.upsert({ where: { id: user.id }, create: { id: user.id, name: user.name }, update: { name: user.name } });
    if (cache.size > 10000) cache.clear();
    cache.set(token, { user, expires: Math.min(Date.now() + CACHE_MS, expiryOf(token)) });
    req.user = user;
    next();
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
}

// Drops a deleted user's cached sign-ins, so their tokens are checked with the main server again
auth.forgetUser = (userId) => {
  for (const [token, entry] of cache) if (entry.user.id === userId) cache.delete(token);
};

module.exports = auth;
