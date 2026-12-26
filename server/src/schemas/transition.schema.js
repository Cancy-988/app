import { z } from 'zod';
import { checkAppliedOnNotInFuture } from './application.schema.js';
import { STATUSES } from '../constants.js';
import { parseDateOnly } from '../utils/dates.js';

const dateOnly = z
  .string({ error: 'Use a real date (YYYY-MM-DD)' })
  .refine((value) => parseDateOnly(value) !== undefined, 'Use a real date (YYYY-MM-DD)');

export const changeStatusSchema = z
  .strictObject({
    to: z.enum(STATUSES, { error: 'Choose a valid status' }),
    note: z.string().trim().max(200, 'Note must be at most 200 characters').optional(),
    appliedOn: dateOnly.optional(),
  })
  .superRefine(checkAppliedOnNotInFuture);
