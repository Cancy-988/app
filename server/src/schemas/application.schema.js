import { z } from 'zod';
import { CURRENCIES, JOB_TYPES, PERIODS, SOURCES, STATUSES, WORK_MODES } from '../constants.js';
import { addDays, parseDateOnly, todayUTC } from '../utils/dates.js';

const MAX_PAY = 1e9;

// Forms send '' for an empty box. It means "no value": left out on create, cleared on edit.
const clearable = (schema) =>
  z.preprocess((value) => (value === '' ? null : value), schema.nullable()).optional();

const requiredText = (label) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(100, `${label} must be at most 100 characters`);

const text = (label, max) =>
  z.string().trim().max(max, `${label} must be at most ${max} characters`);

const choice = (values, label) => z.enum(values, { error: `Choose a valid ${label}` });

const dateOnly = z
  .string({ error: 'Use a real date (YYYY-MM-DD)' })
  .refine((value) => parseDateOnly(value) !== undefined, 'Use a real date (YYYY-MM-DD)');

const jobUrl = z
  .url({ protocol: /^https?$/, error: 'Enter a link that starts with http:// or https://' })
  .max(500, 'Link must be at most 500 characters');

const pay = z
  .number({ error: 'Enter a number' })
  .min(0, 'Pay cannot be negative')
  .max(MAX_PAY, 'That number is too large');

const compensation = z
  .strictObject({
    min: pay.optional(),
    max: pay.optional(),
    currency: choice(CURRENCIES, 'currency').optional(),
    period: choice(PERIODS, 'period').optional(),
  })
  .refine(({ min, max }) => min === undefined || max === undefined || max >= min, {
    path: ['max'],
    message: 'Maximum must be at least the minimum',
  })
  // A currency with no amounts says nothing, so it is treated as no compensation.
  .transform((value) => (value.min === undefined && value.max === undefined ? null : value));

const editableFields = {
  company: requiredText('Company'),
  role: requiredText('Role'),
  jobType: choice(JOB_TYPES, 'job type').optional(),
  workMode: choice(WORK_MODES, 'work mode').optional(),
  location: clearable(text('Location', 100)),
  jobUrl: clearable(jobUrl),
  source: choice(SOURCES, 'source').optional(),
  compensation: compensation.nullable().optional(),
  appliedOn: clearable(dateOnly),
  nextFollowUpOn: clearable(dateOnly),
  notes: clearable(text('Notes', 2000)),
};

export function checkAppliedOnNotInFuture({ appliedOn }, context) {
  // One day of slack, because the user's calendar can be ahead of UTC.
  if (appliedOn && parseDateOnly(appliedOn) > addDays(todayUTC(), 1)) {
    context.addIssue({
      code: 'custom',
      path: ['appliedOn'],
      message: 'Applied date cannot be in the future',
    });
  }
}

export const createApplicationSchema = z
  .strictObject({ ...editableFields, status: choice(STATUSES, 'status').optional() })
  .superRefine((body, context) => {
    checkAppliedOnNotInFuture(body, context);

    // Mirrors the service: a missing applied date means today, except on the wishlist.
    const appliedOn = body.status === 'wishlist' ? body.appliedOn : (body.appliedOn ?? todayUTC());
    const followUp = body.nextFollowUpOn;
    if (appliedOn && followUp && parseDateOnly(followUp) < parseDateOnly(appliedOn)) {
      context.addIssue({
        code: 'custom',
        path: ['nextFollowUpOn'],
        message: 'Follow-up cannot be before the applied date',
      });
    }
  });

// Status, interviews and history have their own endpoints, so they are not listed here.
export const updateApplicationSchema = z
  .strictObject(editableFields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update')
  .superRefine(checkAppliedOnNotInFuture);

export const SORT_OPTIONS = [
  '-updatedAt',
  'updatedAt',
  '-appliedOn',
  'appliedOn',
  'company',
  '-company',
];

// Query values arrive as strings. A repeated key arrives as an array and fails these types.
export const listQuerySchema = z.strictObject({
  q: text('Search', 100).optional(),
  status: z
    .string()
    .transform((value) => value.split(','))
    .pipe(z.array(choice(STATUSES, 'status')))
    .optional(),
  jobType: choice(JOB_TYPES, 'job type').optional(),
  workMode: choice(WORK_MODES, 'work mode').optional(),
  archived: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  sort: z.enum(SORT_OPTIONS, { error: 'Choose a valid sort order' }).default('-updatedAt'),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
