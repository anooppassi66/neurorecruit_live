const cron = require('node-cron');
const Job = require('../models/Job');

const MAX_AGE_DAYS = 15;

// Every day at midnight (server time), delete job posts created more than 15 days ago.
function scheduleOldJobCleanup() {
  return cron.schedule('0 0 * * *', async () => {
    try {
      const cutoff = new Date(Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000);
      const { deletedCount } = await Job.deleteMany({ createdAt: { $lt: cutoff } });
      console.log(`Old job cleanup: deleted ${deletedCount} job post(s) created before ${cutoff.toISOString()}`);
    } catch (err) {
      console.error('Old job cleanup failed:', err);
    }
  });
}

module.exports = scheduleOldJobCleanup;
