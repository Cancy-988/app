// Mirrors server/src/constants.js and utils/transitions.js. constants.test.js fails if they drift.
export const STATUSES = [
  'wishlist',
  'applied',
  'screening',
  'interviewing',
  'offer',
  'accepted',
  'rejected',
  'withdrawn',
];
export const CLOSED_STATUSES = ['accepted', 'rejected', 'withdrawn'];
export const NEXT_STATUSES = {
  wishlist: ['applied', 'withdrawn'],
  applied: ['screening', 'interviewing', 'offer', 'rejected', 'withdrawn'],
  screening: ['interviewing', 'offer', 'rejected', 'withdrawn'],
  interviewing: ['offer', 'rejected', 'withdrawn'],
  offer: ['accepted', 'rejected', 'withdrawn'],
  accepted: [],
  rejected: ['applied'],
  withdrawn: ['applied'],
};

export const JOB_TYPES = ['internship', 'full-time', 'part-time', 'contract'];
export const WORK_MODES = ['onsite', 'hybrid', 'remote'];
export const SOURCES = ['linkedin', 'company-site', 'job-board', 'referral', 'campus', 'other'];
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];
export const PERIODS = ['month', 'year'];
export const INTERVIEW_TYPES = ['phone', 'video', 'onsite', 'assignment', 'hr'];
export const INTERVIEW_OUTCOMES = ['pending', 'passed', 'failed', 'cancelled'];

// Colour is never the only signal: the label is always written beside the dot.
export const STATUS_DOTS = {
  wishlist: 'bg-muted-foreground',
  applied: 'bg-sky-500',
  screening: 'bg-amber-500',
  interviewing: 'bg-violet-500',
  offer: 'bg-ok',
  accepted: 'bg-ok',
  rejected: 'bg-danger',
  withdrawn: 'border border-muted-foreground',
};
