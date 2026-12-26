// Fills the database with a demo account. Safe to run again: it replaces only that account's data.
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcrypt';
import { env } from '../src/config/env.js';
import { connectDb, disconnectDb } from '../src/db/connect.js';
import { Application } from '../src/models/application.model.js';
import { User } from '../src/models/user.model.js';
import { addDays, todayUTC } from '../src/utils/dates.js';
import { logger } from '../src/utils/logger.js';

// Demo-only credentials, for local use and screenshots.
export const DEMO = { name: 'Demo User', email: 'demo@applytrail.dev', password: 'demo-pass-1' };

// The statuses an application passed through to reach its current one.
const PATHS = {
  wishlist: ['wishlist'],
  applied: ['applied'],
  screening: ['applied', 'screening'],
  interviewing: ['applied', 'screening', 'interviewing'],
  offer: ['applied', 'interviewing', 'offer'],
  accepted: ['applied', 'interviewing', 'offer', 'accepted'],
  rejected: ['applied', 'screening', 'rejected'],
  withdrawn: ['applied', 'withdrawn'],
};

// company, role, status, days since applying, extras. All companies are made up.
const ROWS = [
  ['Northwind Labs', 'Backend intern', 'interviewing', 16, { interviewIn: 2 }],
  ['Bluepeak', 'Frontend developer', 'interviewing', 23, { interviewIn: 4 }],
  ['Cedar Analytics', 'Data engineer intern', 'interviewing', 30, { interviewIn: 6 }],
  ['Harbor Stack', 'Full-stack developer', 'interviewing', 37, { interviewIn: -2 }],
  ['Quillworks', 'Software engineer', 'offer', 44, {}],
  ['Lumen Grid', 'Platform intern', 'offer', 51, {}],
  ['Fernway', 'Web developer', 'accepted', 66, {}],
  ['Orbit Foundry', 'QA engineer', 'screening', 9, { followUpIn: -4 }],
  ['Maple Circuit', 'DevOps intern', 'screening', 12, { followUpIn: -1 }],
  ['Tidewater AI', 'Machine learning intern', 'screening', 18, { followUpIn: 0 }],
  ['Juniper Path', 'Android developer', 'applied', 1, { followUpIn: 2 }],
  ['Copperfield', 'API developer', 'applied', 2, {}],
  ['Sable Systems', 'Support engineer', 'applied', 3, {}],
  ['Kestrel Health', 'Frontend intern', 'applied', 6, {}],
  ['Riverbend', 'Backend developer', 'applied', 8, {}],
  ['Aster Mobility', 'Software intern', 'applied', 15, {}],
  ['Granite Pay', 'Node.js developer', 'applied', 20, {}],
  ['Willow Commerce', 'React developer', 'rejected', 27, {}],
  ['Summit Byte', 'Cloud intern', 'rejected', 34, {}],
  ['Pinecrest', 'Database intern', 'rejected', 58, {}],
  ['Echo Meadow', 'UI engineer', 'withdrawn', 41, {}],
  ['Nimbus Forge', 'Security intern', 'wishlist', 0, {}],
  ['Solstice Labs', 'Product engineer', 'wishlist', 0, {}],
  ['Old Mill Data', 'Analyst intern', 'applied', 68, { archived: true }],
  ['Drift Harbor', 'Java developer', 'rejected', 63, { archived: true }],
];

const MODES = ['remote', 'hybrid', 'onsite'];
const SOURCES = ['linkedin', 'campus', 'referral', 'company-site', 'job-board'];
const CITIES = ['Bengaluru', 'Pune', 'Hyderabad', 'Indore'];

const daysFromNow = (days) => new Date(Date.now() + days * 86_400_000);

function historyFor(status, age) {
  const path = PATHS[status];
  return path.map((to, index) => ({
    from: index === 0 ? null : path[index - 1],
    to,
    // Spread the moves evenly between the applied date and today.
    at: daysFromNow(-age + (age * index) / path.length),
  }));
}

function build(userId, [company, role, status, age, extra], index) {
  const intern = /intern/i.test(role);
  const interview = extra.interviewIn !== undefined && {
    round: 'Technical round',
    type: 'video',
    scheduledAt: daysFromNow(extra.interviewIn),
    durationMins: 60,
  };
  return new Application({
    user: userId,
    company,
    role,
    status,
    jobType: intern ? 'internship' : 'full-time',
    workMode: MODES[index % MODES.length],
    source: SOURCES[index % SOURCES.length],
    location: CITIES[index % CITIES.length],
    compensation: intern
      ? { min: 20_000 + index * 500, max: 35_000 + index * 500, period: 'month' }
      : { min: 600_000 + index * 20_000, max: 900_000 + index * 20_000, period: 'year' },
    appliedOn: status === 'wishlist' ? undefined : addDays(todayUTC(), -age),
    nextFollowUpOn:
      extra.followUpIn === undefined ? undefined : addDays(todayUTC(), extra.followUpIn),
    interviews: interview ? [interview] : [],
    statusHistory: historyFor(status, age),
    archivedAt: extra.archived ? new Date() : null,
  });
}

/** @returns {Promise<number>} how many applications were created */
export async function seedDemoData() {
  const existing = await User.findOne({ email: DEMO.email });
  if (existing) {
    await Application.deleteMany({ user: existing._id });
    await existing.deleteOne();
  }
  const passwordHash = await bcrypt.hash(DEMO.password, 12);
  const user = await User.create({ name: DEMO.name, email: DEMO.email, passwordHash });
  for (const [index, row] of ROWS.entries()) await build(user._id, row, index).save();
  return ROWS.length;
}

async function main() {
  if (env.NODE_ENV === 'production') {
    logger.error('Refusing to seed a production database.');
    process.exit(1);
  }
  await connectDb(env.MONGODB_URI, env.MONGODB_DB_NAME);
  const count = await seedDemoData();
  logger.info(
    `Seeded ${count} applications for ${DEMO.email} (password in server/scripts/seed.js)`,
  );
  await disconnectDb();
}

// Run only when called directly, so the test can import seedDemoData.
if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
