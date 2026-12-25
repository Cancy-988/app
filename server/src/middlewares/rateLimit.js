import { rateLimit } from 'express-rate-limit';
import { ApiError } from '../utils/ApiError.js';

const WINDOW_MS = 15 * 60 * 1000;

// A factory, so each app instance (and each test) gets its own counters.
function createLimiter(limit) {
  return rateLimit({
    windowMs: WINDOW_MS,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(
        new ApiError(429, 'Too many attempts. Try again in a few minutes.', {
          code: 'RATE_LIMITED',
        }),
      ),
  });
}

export const createApiLimiter = (limit = 300) => createLimiter(limit);
export const createAuthLimiter = (limit = 10) => createLimiter(limit);
// Separate and looser: a signed-in browser refreshes on its own, and that must not block a login.
export const createRefreshLimiter = (limit = 30) => createLimiter(limit);
