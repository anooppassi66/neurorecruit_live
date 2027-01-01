const { PrismaClient } = require('./generated/prisma');
const { PrismaPg } = require('@prisma/adapter-pg');

// One Prisma client for the whole service
module.exports = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
