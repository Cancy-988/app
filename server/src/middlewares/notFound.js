import { ApiError } from '../utils/ApiError.js';

export function notFound() {
  throw new ApiError(404, 'Not found.', { code: 'NOT_FOUND' });
}
