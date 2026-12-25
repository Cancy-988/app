import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDb, disconnectDb } from '../src/db/connect.js';

describe('GET /api/v1/health', () => {
  it('returns 200 and reports the database as connected', async () => {
    const response = await request(createApp()).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      data: { status: 'ok', db: 'connected' },
    });
  });

  it('returns 503 while the database is disconnected', async () => {
    await disconnectDb();
    const response = await request(createApp()).get('/api/v1/health');
    await connectDb(process.env.TEST_MONGO_URI, 'applytrail-test');

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({ success: false, data: { db: 'disconnected' } });
  });
});
