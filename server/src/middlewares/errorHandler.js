import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { sendFailure } from '../utils/ApiResponse.js';
import { logger } from '../utils/logger.js';
import { toFieldErrors } from '../utils/toFieldErrors.js';

const JWT_ERRORS = new Set(['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError']);

const validationError = (errors) =>
  new ApiError(400, 'Please correct the highlighted fields.', { code: 'VALIDATION_ERROR', errors });

/** Maps any thrown value to the ApiError the client is allowed to see. */
function toApiError(error) {
  if (error instanceof ApiError) return error;
  if (error instanceof ZodError) return validationError(toFieldErrors(error));
  if (error instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(error.errors).map(({ path, message }) => ({
      field: path,
      message,
    }));
    return validationError(errors);
  }
  if (error instanceof mongoose.Error.CastError) {
    return new ApiError(400, 'That id is not valid.', { code: 'INVALID_ID' });
  }
  if (error?.code === 11000) {
    return new ApiError(409, 'That already exists.', { code: 'DUPLICATE' });
  }
  if (JWT_ERRORS.has(error?.name)) {
    return new ApiError(401, 'Please sign in again.', { code: 'UNAUTHENTICATED' });
  }
  if (error?.type === 'entity.parse.failed') {
    return new ApiError(400, 'The request body is not valid JSON.', { code: 'INVALID_JSON' });
  }
  if (error?.type === 'entity.too.large') {
    return new ApiError(413, 'The request is too large.', { code: 'PAYLOAD_TOO_LARGE' });
  }
  return new ApiError(500, 'Something went wrong on our side. Please try again.', {
    code: 'INTERNAL_ERROR',
  });
}

// Express recognises an error handler by its four parameters, so `next` must stay.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const apiError = toApiError(error);
  // Only the stack is logged: error objects can carry request bodies or field values.
  if (apiError.status >= 500) logger.error(error?.stack ?? String(error));
  return sendFailure(res, apiError);
}
