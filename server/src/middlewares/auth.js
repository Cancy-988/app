import { User } from '../models/user.model.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/tokens.js';

const bearerToken = (req) => req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];

/** Sets req.user, or fails with 401 without saying why. */
export async function authRequired(req, res, next) {
  // Throws a JWT error when the token is missing, expired or forged: a 401 in the error handler.
  const { sub } = verifyAccessToken(req.cookies.at ?? bearerToken(req));
  const user = await User.findById(sub);
  if (!user) throw new ApiError(401, 'Please sign in again.', { code: 'UNAUTHENTICATED' });
  req.user = user;
  next();
}
