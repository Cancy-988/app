import { ApiError } from '../utils/ApiError.js';

const OBJECT_ID = /^[a-f\d]{24}$/i;

/** For router.param: rejects a malformed id before any query runs. */
export function checkId(req, res, next, value) {
  if (!OBJECT_ID.test(value)) {
    throw new ApiError(400, 'That id is not valid.', { code: 'INVALID_ID' });
  }
  next();
}
