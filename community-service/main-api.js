// Calls the main Neurocruit API (the MongoDB server that owns users and sign-in) with the caller's token
const MAIN_API_URL = process.env.MAIN_API_URL || 'http://localhost:5001';

module.exports = function mainApi(path, authorization, init = {}) {
  return fetch(`${MAIN_API_URL}${path}`, {
    ...init,
    headers: { Authorization: authorization, ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
    signal: AbortSignal.timeout(5000),
  });
};
