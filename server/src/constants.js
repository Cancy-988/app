// Enums for the Application model. The client and the Zod schemas import the
// same lists later, so every allowed value is written once (docs/04 §3).

export const JOB_TYPES = ['internship', 'full-time', 'part-time', 'contract'];
export const WORK_MODES = ['onsite', 'hybrid', 'remote'];
export const SOURCES = ['linkedin', 'company-site', 'job-board', 'referral', 'campus', 'other'];
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'];
export const PERIODS = ['month', 'year'];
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
export const INTERVIEW_TYPES = ['phone', 'video', 'onsite', 'assignment', 'hr'];
export const INTERVIEW_OUTCOMES = ['pending', 'passed', 'failed', 'cancelled'];

// The statuses that end the pipeline: isActive becomes false and nextFollowUpOn is cleared.
export const FINAL_STATUSES = ['accepted', 'rejected', 'withdrawn'];
