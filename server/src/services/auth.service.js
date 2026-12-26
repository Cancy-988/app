import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { User } from '../models/user.model.js';
import { removeAllForUser } from './application.service.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';

// A low cost keeps the tests fast. It is never used outside them.
const SALT_ROUNDS = env.NODE_ENV === 'test' ? 4 : 12;
// Compared against when no user matches, so both failures take about as long.
const DUMMY_HASH = await bcrypt.hash('no-such-user', SALT_ROUNDS);

const emailTaken = () =>
  new ApiError(409, 'An account with this email already exists.', { code: 'EMAIL_TAKEN' });
const invalidCredentials = (message = "That email and password don't match.") =>
  new ApiError(401, message, { code: 'INVALID_CREDENTIALS' });
const sessionEnded = () => new ApiError(401, 'Please sign in again.', { code: 'UNAUTHENTICATED' });

function createTokens(userId) {
  return { accessToken: signAccessToken(userId), refreshToken: signRefreshToken(userId) };
}

/** Starts a new session and saves the user. Any earlier refresh token stops working. */
async function startSession(user) {
  const tokens = createTokens(user.id);
  user.refreshTokenHash = hashToken(tokens.refreshToken);
  await user.save();
  return tokens;
}

/** Throws INVALID_CREDENTIALS unless `password` is this user's password. */
async function findUserWithPassword(userId, password) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw sessionEnded();
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    throw invalidCredentials('That password is not correct.');
  }
  return user;
}

/**
 * @returns {Promise<{ user: object, tokens: object }>}
 * @throws {ApiError} EMAIL_TAKEN
 */
export async function register({ name, email, password }) {
  if (await User.exists({ email })) throw emailTaken();

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = new User({ name, email, passwordHash, lastLoginAt: new Date() });
  try {
    return { user, tokens: await startSession(user) };
  } catch (error) {
    // Another request registered this email between the check and the save.
    if (error.code === 11000) throw emailTaken();
    throw error;
  }
}

/**
 * @returns {Promise<{ user: object, tokens: object }>}
 * @throws {ApiError} INVALID_CREDENTIALS, the same for an unknown email and a wrong password
 */
export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches) throw invalidCredentials();

  user.lastLoginAt = new Date();
  return { user, tokens: await startSession(user) };
}

/**
 * Exchanges a refresh token for a new pair. Each token works once.
 * @throws {ApiError} UNAUTHENTICATED, or a JWT error for a bad or expired token
 */
export async function refresh(refreshToken) {
  if (!refreshToken) throw sessionEnded();
  const { sub } = verifyRefreshToken(refreshToken);
  const tokens = createTokens(sub);

  // One atomic check-and-replace, so two requests cannot both use the same token.
  const user = await User.findOneAndUpdate(
    { _id: sub, refreshTokenHash: hashToken(refreshToken) },
    { refreshTokenHash: hashToken(tokens.refreshToken) },
  );
  if (!user) throw sessionEnded();
  return { tokens };
}

/** Ends the session that owns this token. Never throws: signing out must always work. */
export async function logout(refreshToken) {
  if (!refreshToken) return;
  try {
    const { sub } = verifyRefreshToken(refreshToken);
    // Matching the hash means a stale cookie cannot end a newer session.
    await User.updateOne(
      { _id: sub, refreshTokenHash: hashToken(refreshToken) },
      { $unset: { refreshTokenHash: 1 } },
    );
  } catch (error) {
    logger.warn(`Logout could not end the stored session: ${error.name}`);
  }
}

export async function updateMe(user, { name }) {
  user.name = name;
  await user.save();
  return user;
}

/**
 * @returns {Promise<{ tokens: object }>} fresh tokens for the session that made the change
 * @throws {ApiError} INVALID_CREDENTIALS, VALIDATION_ERROR when the new password is not new
 */
export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await findUserWithPassword(userId, currentPassword);
  if (newPassword === currentPassword) {
    throw new ApiError(400, 'Please correct the highlighted fields.', {
      code: 'VALIDATION_ERROR',
      errors: [{ field: 'newPassword', message: 'Choose a password you are not using now' }],
    });
  }
  user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  // The new refresh hash replaces the old one, which signs out other sessions.
  return { tokens: await startSession(user) };
}

/** @throws {ApiError} INVALID_CREDENTIALS */
export async function deleteAccount(userId, { password }) {
  const user = await findUserWithPassword(userId, password);
  // Applications first: an interruption can leave a user without data, never data without a user.
  await removeAllForUser(userId);
  await user.deleteOne();
}
