// Runs before every test file: each file gets its own real, in-memory MongoDB.
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll } from 'vitest';
import { connectDb, disconnectDb } from '../src/db/connect.js';

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.TEST_MONGO_URI = mongo.getUri();
  await connectDb(mongo.getUri(), 'applytrail-test');
});

afterAll(async () => {
  await disconnectDb();
  await mongo.stop();
});
