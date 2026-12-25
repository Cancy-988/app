import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/user.model.js';
import { hashToken } from '../src/utils/tokens.js';

const account = { name: 'Asha', email: 'asha@example.com', password: 'secret-123' };
const app = createApp({ authLimit: 1000, refreshLimit: 1000 });

// An agent keeps cookies between calls, as a browser does.
const newAgent = (target = app) => request.agent(target).set('X-Requested-With', 'ApplyTrail');

async function signUp(overrides = {}) {
  const agent = newAgent();
  const response = await agent.post('/api/v1/auth/register').send({ ...account, ...overrides });
  return { agent, response };
}

const cookiesOf = (response) => response.headers['set-cookie'] ?? [];
const cookie = (response, name) => cookiesOf(response).find((line) => line.startsWith(`${name}=`));
const pair = (response, name) => cookie(response, name).split(';')[0];
const storedUser = () =>
  User.findOne({ email: account.email }).select('+passwordHash +refreshTokenHash').lean();

const withRefreshCookie = (value) =>
  request(app)
    .post('/api/v1/auth/refresh')
    .set('X-Requested-With', 'ApplyTrail')
    .set('Cookie', value);

describe('register', () => {
  it('creates the account, sets httpOnly cookies and returns no secrets', async () => {
    const { response } = await signUp();

    expect(response.status).toBe(201);
    expect(Object.keys(response.body.data.user).sort()).toEqual([
      'createdAt',
      'email',
      'id',
      'name',
    ]);
    expect(response.body.data).not.toHaveProperty('tokens');
    expect(cookie(response, 'at')).toMatch(/Path=\/;.*HttpOnly.*SameSite=Lax/);
    expect(cookie(response, 'rt')).toMatch(/Path=\/api\/v1\/auth;.*HttpOnly.*SameSite=Lax/);
  });

  it('stores hashes, never the password or the refresh token', async () => {
    const { response } = await signUp();
    const user = await storedUser();
    const refreshToken = pair(response, 'rt').slice('rt='.length);

    expect(user.passwordHash).not.toBe(account.password);
    expect(await bcrypt.compare(account.password, user.passwordHash)).toBe(true);
    expect(user.refreshTokenHash).toBe(hashToken(refreshToken));
  });

  it('treats an email in another case or with spaces as taken', async () => {
    await signUp();
    const { response } = await signUp({ email: '  ASHA@Example.com ' });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('EMAIL_TAKEN');
  });

  it('lets only one of two simultaneous registrations through', async () => {
    const results = await Promise.all([signUp(), signUp()]);
    const statuses = results.map(({ response }) => response.status).sort();

    expect(statuses).toEqual([201, 409]);
    expect(await User.countDocuments()).toBe(1);
  });

  it.each([
    ['a 1-character name', { name: 'A' }, 'name'],
    ['a 61-character name', { name: 'a'.repeat(61) }, 'name'],
    ['a name of spaces', { name: '    ' }, 'name'],
    ['a bad email', { email: 'nope' }, 'email'],
    ['a 7-character password', { password: 'abc1234' }, 'password'],
    ['73 bytes', { password: `a1${'x'.repeat(71)}` }, 'password'],
    ['73 bytes in 38 characters', { password: `a1x${'é'.repeat(35)}` }, 'password'],
    ['letters only', { password: 'abcdefgh' }, 'password'],
    ['digits only', { password: '12345678' }, 'password'],
    ['an unknown field', { isAdmin: true }, 'isAdmin'],
  ])('rejects %s', async (label, overrides, field) => {
    const { response } = await signUp(overrides);

    expect(response.status).toBe(400);
    expect(response.body.errors.map((error) => error.field)).toContain(field);
    expect(await User.countDocuments()).toBe(0);
  });

  it('accepts a password of exactly 72 bytes', async () => {
    const { response } = await signUp({ password: `a1${'x'.repeat(70)}` });

    expect(response.status).toBe(201);
  });
});

describe('login', () => {
  const login = (body) => newAgent().post('/api/v1/auth/login').send(body);

  it('signs in and records the time', async () => {
    await signUp();
    const response = await login({ email: 'ASHA@example.com', password: account.password });

    expect(response.status).toBe(200);
    expect(cookie(response, 'at')).toBeDefined();
    expect((await storedUser()).lastLoginAt).toBeInstanceOf(Date);
  });

  it('answers a wrong password and an unknown email identically', async () => {
    await signUp();
    const compare = vi.spyOn(bcrypt, 'compare');
    const wrong = await login({ email: account.email, password: 'wrong-123' });
    const unknown = await login({ email: 'nobody@example.com', password: 'wrong-123' });

    expect(wrong.status).toBe(401);
    expect(wrong.body.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.status).toBe(wrong.status);
    expect(unknown.body).toEqual(wrong.body);
    expect(compare).toHaveBeenCalledTimes(2); // the unknown email is hashed against a dummy
    compare.mockRestore();
  });

  it('refuses a Mongo operator in place of a string', async () => {
    await signUp();
    const response = await login({ email: { $gt: '' }, password: account.password });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
  });

  it('answers 429 with Retry-After when the limit is used up', async () => {
    const limited = createApp({ authLimit: 2 });
    const attempt = () => newAgent(limited).post('/api/v1/auth/login').send({});
    await attempt();
    await attempt();
    const response = await attempt();

    expect(response.status).toBe(429);
    expect(response.body.code).toBe('RATE_LIMITED');
    expect(response.headers['retry-after']).toBeDefined();
  });
});

describe('access token', () => {
  it('works from the cookie and from a Bearer header', async () => {
    const { agent, response } = await signUp();
    const token = pair(response, 'at').slice('at='.length);

    expect((await agent.get('/api/v1/auth/me')).body.data.user.email).toBe(account.email);
    const bearer = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(bearer.status).toBe(200);
  });

  const unsigned = (sub) =>
    [{ alg: 'none', typ: 'JWT' }, { sub }]
      .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'))
      .join('.') + '.';

  it.each([
    ['missing', () => ''],
    ['garbage', () => 'abc.def.ghi'],
    ['expired', (sub) => jwt.sign({ sub, exp: 1 }, process.env.JWT_ACCESS_SECRET)],
    ['wrongly signed', (sub) => jwt.sign({ sub }, 'another-secret')],
    ['a refresh token', (sub) => jwt.sign({ sub }, process.env.JWT_REFRESH_SECRET)],
    ['unsigned', unsigned],
  ])('is refused when %s', async (label, makeToken) => {
    const { response } = await signUp();
    const token = makeToken(response.body.data.user.id);
    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);

    expect(me.status).toBe(401);
    expect(me.body.code).toBe('UNAUTHENTICATED');
  });

  it('is refused once its user is deleted', async () => {
    const { agent } = await signUp();
    await User.deleteMany({});

    expect((await agent.get('/api/v1/auth/me')).status).toBe(401);
  });
});

describe('refresh', () => {
  it('rotates the token, and the old one stops working', async () => {
    const { response } = await signUp();
    const oldCookie = pair(response, 'rt');

    const first = await withRefreshCookie(oldCookie);
    const replay = await withRefreshCookie(oldCookie);
    const next = await withRefreshCookie(pair(first, 'rt'));

    expect(first.status).toBe(200);
    expect(pair(first, 'rt')).not.toBe(oldCookie);
    expect(replay.status).toBe(401);
    expect(cookie(replay, 'rt')).toMatch(/^rt=;/);
    expect(next.status).toBe(200); // the replay did not end the newer session
  });

  it('lets only one of two simultaneous uses of a token through', async () => {
    const { response } = await signUp();
    const value = pair(response, 'rt');
    const results = await Promise.all([withRefreshCookie(value), withRefreshCookie(value)]);

    expect(results.map((result) => result.status).sort()).toEqual([200, 401]);
  });

  it('answers 401 without a cookie', async () => {
    const response = await newAgent().post('/api/v1/auth/refresh');

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('UNAUTHENTICATED');
  });
});

describe('logout', () => {
  it('ends the session and clears both cookies', async () => {
    const { agent, response } = await signUp();
    const out = await agent.post('/api/v1/auth/logout');

    expect(out.status).toBe(200);
    expect(cookie(out, 'at')).toMatch(/^at=;/);
    expect(cookie(out, 'rt')).toMatch(/^rt=;/);
    expect((await storedUser()).refreshTokenHash).toBeUndefined();
    expect((await withRefreshCookie(pair(response, 'rt'))).status).toBe(401);
  });

  it('still answers 200 with no cookie or a broken one', async () => {
    const agent = newAgent();

    expect((await agent.post('/api/v1/auth/logout')).status).toBe(200);
    const broken = await agent.post('/api/v1/auth/logout').set('Cookie', 'rt=broken');
    expect(broken.status).toBe(200);
    expect(cookie(broken, 'rt')).toMatch(/^rt=;/);
  });
});

describe('account changes', () => {
  it('changes the name and refuses other fields', async () => {
    const { agent } = await signUp();

    const ok = await agent.patch('/api/v1/auth/me').send({ name: 'Asha K' });
    const bad = await agent.patch('/api/v1/auth/me').send({ email: 'new@example.com' });

    expect(ok.body.data.user.name).toBe('Asha K');
    expect(bad.status).toBe(400);
    expect((await storedUser()).name).toBe('Asha K');
  });

  it('keeps this session and ends others when the password changes', async () => {
    const { agent, response } = await signUp();
    const earlierRefresh = pair(response, 'rt');

    const changed = await agent
      .patch('/api/v1/auth/password')
      .send({ currentPassword: account.password, newPassword: 'another-456' });

    expect(changed.status).toBe(200);
    expect((await withRefreshCookie(earlierRefresh)).status).toBe(401);
    expect((await withRefreshCookie(pair(changed, 'rt'))).status).toBe(200);
  });

  it.each([
    ['a wrong current password', 'wrong-123', 'another-456', 401, 'INVALID_CREDENTIALS'],
    ['an unchanged password', account.password, account.password, 400, 'VALIDATION_ERROR'],
  ])('rejects %s', async (label, currentPassword, newPassword, status, code) => {
    const { agent } = await signUp();
    const before = (await storedUser()).passwordHash;

    const response = await agent
      .patch('/api/v1/auth/password')
      .send({ currentPassword, newPassword });

    expect(response.status).toBe(status);
    expect(response.body.code).toBe(code);
    expect((await storedUser()).passwordHash).toBe(before);
  });

  it('deletes the account only with the right password', async () => {
    const { agent } = await signUp();

    const wrong = await agent.delete('/api/v1/auth/me').send({ password: 'wrong-123' });
    expect(wrong.status).toBe(401);
    expect(await User.countDocuments()).toBe(1);

    const right = await agent.delete('/api/v1/auth/me').send({ password: account.password });
    expect(right.status).toBe(200);
    expect(cookie(right, 'at')).toMatch(/^at=;/);
    expect(await User.countDocuments()).toBe(0);
  });
});
