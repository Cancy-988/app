import { ApiError } from '../utils/ApiError.js';

const STATE_CHANGING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Another website cannot add a custom header to a cross-site request without passing CORS first.
export function csrfGuard(req, res, next) {
  if (STATE_CHANGING.has(req.method) && req.get('X-Requested-With') !== 'ApplyTrail') {
    throw new ApiError(403, 'This request was blocked.', { code: 'CSRF_BLOCKED' });
  }
  next();
}
