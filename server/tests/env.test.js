import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env.js';

const valid = {
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb://127.0.0.1:27017',
  MONGODB_DB_NAME: 'applytrail',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
  CLIENT_ORIGIN: 'http://localhost:5174/',
};

describe('parseEnv', () => {
  it('applies defaults and normalises the client origin', () => {
    const { env } = parseEnv(valid);

    expect(env).toMatchObject({
      PORT: 8000,
      ACCESS_TOKEN_TTL: '15m',
      CLIENT_ORIGIN: 'http://localhost:5174',
    });
  });

  it('names a missing variable', () => {
    const { problems } = parseEnv({ ...valid, MONGODB_URI: undefined, JWT_ACCESS_SECRET: 'short' });

    expect(problems).toContain('MONGODB_URI is missing');
  });

  it('rejects a secret under 32 characters outside tests', () => {
    const { problems } = parseEnv({ ...valid, JWT_ACCESS_SECRET: 'short' });

    expect(problems).toEqual(['JWT_ACCESS_SECRET: must be at least 32 characters']);
  });
});

describe('escapeRegex', () => {
  it('makes regex characters literal', async () => {
    const { escapeRegex } = await import('../src/utils/escapeRegex.js');
    const hostile = '(a+)+$[.*';

    expect(new RegExp(escapeRegex(hostile)).test(`x ${hostile} y`)).toBe(true);
  });
});
