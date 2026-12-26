import { ApiError } from './ApiError.js';

// docs/04 §4 -- the only legal status moves. Anything not listed here is rejected.
const ALLOWED_MOVES = {
  wishlist: ['applied', 'withdrawn'],
  applied: ['screening', 'interviewing', 'offer', 'rejected', 'withdrawn'],
  screening: ['interviewing', 'offer', 'rejected', 'withdrawn'],
  interviewing: ['offer', 'rejected', 'withdrawn'],
  offer: ['accepted', 'rejected', 'withdrawn'],
  accepted: [],
  rejected: ['applied'],
  withdrawn: ['applied'],
};

export const allowedNext = (status) => ALLOWED_MOVES[status] ?? [];

/** @throws {ApiError} INVALID_TRANSITION, naming the allowed moves (or that the status is final) */
export function assertTransition(from, to) {
  const allowed = allowedNext(from);
  if (allowed.includes(to)) return;

  const message = allowed.length
    ? `An ${from} application can move to: ${allowed.join(', ')}.`
    : `An ${from} application is final and cannot change status.`;
  throw new ApiError(409, message, { code: 'INVALID_TRANSITION' });
}
