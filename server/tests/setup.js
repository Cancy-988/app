// Runs before every test file: each file gets its own real, in-memory MongoDB.
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { connectDb, disconnectDb } from '../src/db/connect.js';
import { Application } from '../src/models/application.model.js';
import { User } from '../src/models/user.model.js';

let mongo;

beforeAll(async () => {
  // The default 10 s is too short when several copies start at once on Windows.
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });
  process.env.TEST_MONGO_URI = mongo.getUri();
  await connectDb(mongo.getUri(), 'applytrail-test');
  // Without the unique index the duplicate-email/duplicate-application tests would
  // pass or fail by luck.
  await User.syncIndexes();
  await Application.syncIndexes();
});

afterEach(async () => {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
  await disconnectDb();
  await mongo?.stop();
});
