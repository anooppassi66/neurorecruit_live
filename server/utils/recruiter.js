const dotenv = require('dotenv');
dotenv.config();

// The recruiter API, which keeps candidates' resumes in its talent pool
const RECRUITER_API = process.env.RECRUITER_API_URL || 'https://recruit.neurocruit.ai/api/internal';

// Removes a candidate's resume from the talent pool. Returns true once it is gone, or if it was never there.
async function deleteCandidateResume(userId) {
  try {
    const apiRes = await fetch(`${RECRUITER_API}/candidate-resumes/${userId}`, {
      method: 'DELETE',
      headers: { 'X-Service-Key': process.env.CANDIDATE_APP_SERVICE_KEY }
    });
    const apiData = await apiRes.json().catch(() => ({}));
    // NOT_FOUND: no resume was linked to this candidate, so there is nothing to remove there
    if (apiRes.ok || apiData.code === 'NOT_FOUND') return true;
    console.error('Recruiter API resume delete failed:', apiRes.status, apiData);
  } catch (err) {
    console.error('Recruiter API unreachable:', err.message);
  }
  return false;
}

module.exports = { RECRUITER_API, deleteCandidateResume };
