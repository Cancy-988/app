import { format, parseISO } from 'date-fns';

const LABELS = {
  hr: 'HR',
  linkedin: 'LinkedIn',
  onsite: 'On-site',
  'company-site': 'Company site',
  'job-board': 'Job board',
};

/** "full-time" -> "Full-time" */
export const label = (value) => LABELS[value] ?? value.charAt(0).toUpperCase() + value.slice(1);

// parseISO reads "2026-12-01" as a local calendar day, so it never shifts by time zone.
export const formatDay = (value) => (value ? format(parseISO(value), 'd MMM yyyy') : '');
export const formatDateTime = (value) => format(parseISO(value), 'd MMM yyyy, h:mm a');
export const localToday = () => format(new Date(), 'yyyy-MM-dd');
export const toDateTimeInput = (value) => format(parseISO(value), "yyyy-MM-dd'T'HH:mm");

export function formatPay(compensation) {
  if (!compensation) return '';
  const money = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: compensation.currency,
    maximumFractionDigits: 0,
  });
  const amounts = [compensation.min, compensation.max]
    .filter((amount) => amount !== undefined && amount !== null)
    .map((amount) => money.format(amount));
  return `${amounts.join(' – ')} per ${compensation.period}`;
}
