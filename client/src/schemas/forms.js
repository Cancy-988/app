// The same rules and wording as the server's schemas, checked before a request is sent.
// The server still validates everything: these are for quick feedback only.
import { z } from 'zod';
import { localToday } from '@/lib/format.js';

const fitsBcrypt = (value) => new TextEncoder().encode(value).length <= 72;

const email = z.string().trim().pipe(z.email('Enter a valid email address'));
const name = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(60, 'Name must be at most 60 characters');
const existingPassword = z.string().min(1, 'Password is required');
const newPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .refine(fitsBcrypt, 'Password is too long (72 bytes at most)')
  .regex(/\p{L}/u, 'Password needs at least one letter')
  .regex(/\d/, 'Password needs at least one number');

const matches = (field) => [
  (values) => values[field] === values.confirmPassword,
  { path: ['confirmPassword'], message: 'The passwords do not match' },
];

export const loginSchema = z.object({ email, password: existingPassword });
export const registerSchema = z
  .object({ name, email, password: newPassword, confirmPassword: z.string() })
  .refine(...matches('password'));
export const nameSchema = z.object({ name });
export const passwordSchema = z
  .object({ currentPassword: existingPassword, newPassword, confirmPassword: z.string() })
  .refine(...matches('newPassword'));

const requiredText = (label) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(100, `${label} must be at most 100 characters`);
const amount = z
  .string()
  .refine(
    (value) => value === '' || (Number(value) >= 0 && Number(value) <= 1e9),
    'Enter a number',
  );

export const applicationSchema = z
  .object({
    company: requiredText('Company'),
    role: requiredText('Role'),
    jobType: z.string(),
    workMode: z.string(),
    source: z.string(),
    status: z.string(),
    location: z.string().trim().max(100, 'Location must be at most 100 characters'),
    jobUrl: z
      .string()
      .trim()
      .max(500, 'Link must be at most 500 characters')
      .refine(
        (value) => value === '' || /^https?:\/\/\S+$/i.test(value),
        'Enter a link that starts with http:// or https://',
      ),
    appliedOn: z.string(),
    nextFollowUpOn: z.string(),
    payMin: amount,
    payMax: amount,
    currency: z.string(),
    period: z.string(),
    notes: z.string().max(2000, 'Notes must be at most 2000 characters'),
  })
  .superRefine((values, context) => {
    const issue = (path, message) => context.addIssue({ code: 'custom', path: [path], message });
    const wishlist = values.status === 'wishlist';

    if (values.payMin && values.payMax && Number(values.payMax) < Number(values.payMin)) {
      issue('payMax', 'Maximum must be at least the minimum');
    }
    if (!wishlist && values.appliedOn > localToday()) {
      issue('appliedOn', 'Applied date cannot be in the future');
    }
    if (
      !wishlist &&
      values.appliedOn &&
      values.nextFollowUpOn &&
      values.nextFollowUpOn < values.appliedOn
    ) {
      issue('nextFollowUpOn', 'Follow-up cannot be before the applied date');
    }
  });

export const interviewSchema = z.object({
  round: z.string().trim().min(1, 'Round is required').max(80, 'At most 80 characters'),
  type: z.string(),
  scheduledAt: z.string().min(1, 'Enter a date and time'),
  durationMins: z
    .string()
    .refine(
      (value) =>
        value === '' ||
        (Number.isInteger(Number(value)) && Number(value) >= 15 && Number(value) <= 480),
      'Between 15 and 480 minutes',
    ),
  outcome: z.string(),
  notes: z.string().max(1000, 'At most 1000 characters'),
});
