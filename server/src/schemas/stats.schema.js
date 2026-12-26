import { z } from 'zod';
import { addDays, parseDateOnly, todayUTC } from '../utils/dates.js';

const MAX_DRIFT_DAYS = 2;

function isNearServerDate(value) {
  const date = parseDateOnly(value);
  if (!date) return false;
  return (
    date >= addDays(todayUTC(), -MAX_DRIFT_DAYS) && date <= addDays(todayUTC(), MAX_DRIFT_DAYS)
  );
}

// `today` is the user's own calendar date, which can differ from the server's by a day.
export const statsQuerySchema = z.strictObject({
  today: z.string().refine(isNearServerDate, 'Use today’s date (YYYY-MM-DD)').optional(),
});
