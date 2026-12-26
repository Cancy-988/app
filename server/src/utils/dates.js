// Date-only fields (appliedOn, nextFollowUpOn) are stored as a Date at UTC midnight so the
// calendar day never shifts with the server's local timezone (docs/04 §1).

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseDateOnly(value) {
  if (value instanceof Date) {
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }
  if (typeof value !== 'string') return undefined;

  const match = DATE_ONLY.exec(value);
  if (!match) return undefined;

  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  // Date.UTC rolls an out-of-range day/month forward (2026-02-30 becomes March 2), so a
  // mismatch here means the input was never a real calendar date.
  const isRealDate =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;

  return isRealDate ? date : undefined;
}

export function formatDateOnly(date) {
  if (!date) return null;
  return date.toISOString().slice(0, 10);
}

export const todayUTC = () => parseDateOnly(new Date());

export const addDays = (date, days) => {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
};

export function startOfWeekMonday(date) {
  const day = parseDateOnly(date);
  // getUTCDay counts from Sunday; shifting by 6 makes Monday the first day.
  return addDays(day, -((day.getUTCDay() + 6) % 7));
}
