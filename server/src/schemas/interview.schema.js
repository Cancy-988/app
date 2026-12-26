import { z } from 'zod';
import { INTERVIEW_OUTCOMES, INTERVIEW_TYPES } from '../constants.js';

// '' or null clears an optional value.
const clearable = (schema) =>
  z.preprocess((value) => (value === '' ? null : value), schema.nullable()).optional();

const fields = {
  round: z
    .string({ error: 'Round is required' })
    .trim()
    .min(1, 'Round is required')
    .max(80, 'Round must be at most 80 characters'),
  type: z.enum(INTERVIEW_TYPES, { error: 'Choose a valid interview type' }),
  // The offset is required: a time without a zone would be read in the server's zone.
  scheduledAt: z.iso.datetime({ offset: true, error: 'Enter a date and time' }),
  durationMins: clearable(
    z
      .number({ error: 'Enter the minutes as a number' })
      .int('Use whole minutes')
      .min(15, 'At least 15 minutes')
      .max(480, 'At most 480 minutes'),
  ),
  outcome: z.enum(INTERVIEW_OUTCOMES, { error: 'Choose a valid outcome' }).optional(),
  notes: clearable(z.string().trim().max(1000, 'Notes must be at most 1000 characters')),
};

export const createInterviewSchema = z.strictObject(fields);

export const updateInterviewSchema = z
  .strictObject(fields)
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to update');
