// Converts between the form (all strings) and the API's application shape.
import { localToday } from './format.js';

const TEXT_FIELDS = [
  'company',
  'role',
  'jobType',
  'workMode',
  'source',
  'location',
  'jobUrl',
  'appliedOn',
  'nextFollowUpOn',
  'notes',
];
const PAY_FIELDS = ['payMin', 'payMax', 'currency', 'period'];

export function toFormValues(application) {
  const pay = application?.compensation;
  return {
    company: application?.company ?? '',
    role: application?.role ?? '',
    jobType: application?.jobType ?? 'full-time',
    workMode: application?.workMode ?? 'onsite',
    source: application?.source ?? 'other',
    status: application?.status ?? 'applied',
    location: application?.location ?? '',
    jobUrl: application?.jobUrl ?? '',
    appliedOn: application ? (application.appliedOn ?? '') : localToday(),
    nextFollowUpOn: application?.nextFollowUpOn ?? '',
    payMin: String(pay?.min ?? ''),
    payMax: String(pay?.max ?? ''),
    currency: pay?.currency ?? 'INR',
    period: pay?.period ?? 'year',
    notes: application?.notes ?? '',
  };
}

function toCompensation({ payMin, payMax, currency, period }) {
  if (!payMin && !payMax) return null;
  return {
    ...(payMin && { min: Number(payMin) }),
    ...(payMax && { max: Number(payMax) }),
    currency,
    period,
  };
}

export function toCreatePayload(values) {
  const body = { status: values.status };
  for (const field of TEXT_FIELDS) {
    if (values[field] !== '') body[field] = values[field];
  }
  if (values.status === 'wishlist') delete body.appliedOn;
  const compensation = toCompensation(values);
  if (compensation) body.compensation = compensation;
  return body;
}

/** Only what the person changed; an emptied box is sent as '' so the server clears it. */
export function toUpdatePayload(values, dirtyFields) {
  const body = {};
  for (const field of TEXT_FIELDS) {
    if (dirtyFields[field]) body[field] = values[field];
  }
  if (PAY_FIELDS.some((field) => dirtyFields[field])) body.compensation = toCompensation(values);
  return body;
}
