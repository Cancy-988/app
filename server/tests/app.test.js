// The middleware chain as a client sees it.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp();
const post = (body) =>
  request(app)
    .post('/api/v1/nowhere')
    .set('X-Requested-With', 'ApplyTrail')
    .set('Content-Type', 'application/json')
    .send(body);

describe('app middleware', () => {
  it('answers an unknown route with the 404 envelope', async () => {
    const response = await request(app).get('/api/v1/nowhere');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ success: false, message: 'Not found.', code: 'NOT_FOUND' });
  });

  it('rejects malformed JSON with INVALID_JSON', async () => {
    const response = await post('{"name":');

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_JSON');
  });

  it('rejects a body over 16 kb', async () => {
    const response = await post(JSON.stringify({ notes: 'x'.repeat(17 * 1024) }));

    expect(response.status).toBe(413);
    expect(response.body.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it.each(['post', 'put', 'patch', 'delete'])(
    'blocks %s without the X-Requested-With header',
    async (method) => {
      const response = await request(app)[method]('/api/v1/nowhere');

      expect(response.status).toBe(403);
      expect(response.body.code).toBe('CSRF_BLOCKED');
    },
  );

  it('sends CORS headers only to the allowed origin', async () => {
    const allowed = await request(app)
      .options('/api/v1/health')
      .set('Origin', 'http://localhost:5174')
      .set('Access-Control-Request-Method', 'GET');
    const other = await request(app).get('/api/v1/health').set('Origin', 'https://evil.example');

    expect(allowed.status).toBe(204);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5174');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('answers 429 with Retry-After once the limit is used up', async () => {
    const limited = createApp({ apiLimit: 1 });
    await request(limited).get('/api/v1/health');
    const response = await request(limited).get('/api/v1/health');

    expect(response.status).toBe(429);
    expect(response.body.code).toBe('RATE_LIMITED');
    expect(response.headers['retry-after']).toBeDefined();
  });
});

describe('serving the built client', () => {
  const clientDir = mkdtempSync(join(tmpdir(), 'applytrail-client-'));
  writeFileSync(join(clientDir, 'index.html'), '<div id="root"></div>');
  const site = createApp({ clientDir });

  it.each(['/', '/dashboard', '/applications/new'])('answers %s with the page', async (path) => {
    const response = await request(site).get(path);

    expect(response.status).toBe(200);
    expect(response.text).toContain('id="root"');
  });

  it.each(['/api/v1/nowhere', '/assets/missing.js'])('still answers 404 for %s', async (path) => {
    const response = await request(site).get(path);

    expect(response.status).toBe(404);
  });
});
