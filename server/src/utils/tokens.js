import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const ALGORITHM = 'HS256';
const UNIT_MS = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };

export const ttlToMs = (ttl) => Number(ttl.slice(0, -1)) * UNIT_MS[ttl.slice(-1)];

// jwtid makes every token unique, even two signed for one user within the same second.
const sign = (userId, secret, expiresIn) =>
  jwt.sign({}, secret, {
    algorithm: ALGORITHM,
    subject: userId,
    expiresIn,
    jwtid: randomUUID(),
  });

// Naming the algorithm refuses unsigned ("alg: none") tokens.
const verify = (token, secret) => jwt.verify(token, secret, { algorithms: [ALGORITHM] });

export const signAccessToken = (userId) =>
  sign(userId, env.JWT_ACCESS_SECRET, env.ACCESS_TOKEN_TTL);
export const signRefreshToken = (userId) =>
  sign(userId, env.JWT_REFRESH_SECRET, env.REFRESH_TOKEN_TTL);
export const verifyAccessToken = (token) => verify(token, env.JWT_ACCESS_SECRET);
export const verifyRefreshToken = (token) => verify(token, env.JWT_REFRESH_SECRET);

// A fast hash is enough here: the token is long and random, unlike a password.
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

function cookieOptions(path) {
  return {
    path,
    httpOnly: true, // page scripts cannot read the token
    // Cross-site cookies need SameSite=None, which browsers accept only with Secure.
    secure: env.NODE_ENV === 'production' || env.CROSS_SITE,
    sameSite: env.CROSS_SITE ? 'none' : 'lax',
  };
}

export const accessCookieOptions = () => cookieOptions('/');
// The refresh token is sent only to the auth endpoints.
export const refreshCookieOptions = () => cookieOptions('/api/v1/auth');
