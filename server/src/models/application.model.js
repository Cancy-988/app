import mongoose from 'mongoose';
import {
  CURRENCIES,
  FINAL_STATUSES,
  INTERVIEW_OUTCOMES,
  INTERVIEW_TYPES,
  JOB_TYPES,
  PERIODS,
  SOURCES,
  STATUSES,
  WORK_MODES,
} from '../constants.js';
import { formatDateOnly, parseDateOnly } from '../utils/dates.js';

// trim, lowercase, collapse inner whitespace: used for both search and duplicate detection.
const normalise = (text) => text.trim().toLowerCase().replace(/\s+/g, ' ');

// Has its own _id (returned as `id`) because the client lists and edits individual interviews.
// An empty value clears the field. Anything else that is not a real calendar date becomes an
// Invalid Date, which Mongoose refuses, so the value already stored is not lost.
const toDateOnly = (value) => {
  if (value === '') return null;
  if (value === undefined || value === null) return value;
  return parseDateOnly(value) ?? new Date(Number.NaN);
};

const dateOnly = {
  type: Date,
  set: toDateOnly,
  cast: '{PATH} must be a valid date (YYYY-MM-DD)',
};

const interviewSchema = new mongoose.Schema(
  {
    round: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    type: { type: String, required: true, enum: INTERVIEW_TYPES },
    scheduledAt: { type: Date, required: true },
    durationMins: {
      type: Number,
      min: 15,
      max: 480,
      validate: {
        validator: (value) => value == null || Number.isInteger(value),
        message: 'durationMins must be a whole number of minutes',
      },
    },
    outcome: { type: String, enum: INTERVIEW_OUTCOMES, default: 'pending' },
    notes: { type: String, trim: true, maxlength: 1000 },
  },
  { _id: true },
);

// System-written only, so it never needs its own id.
const historySchema = new mongoose.Schema(
  {
    // `from` is null for the first entry (creation); plain `enum` would reject that null.
    from: {
      type: String,
      default: null,
      validate: {
        validator: (value) => value === null || STATUSES.includes(value),
        message: 'from must be a valid status or null',
      },
    },
    to: { type: String, required: true, enum: STATUSES },
    at: { type: Date, required: true },
    note: { type: String, trim: true, maxlength: 200 },
  },
  { _id: false },
);

const compensationSchema = new mongoose.Schema(
  {
    min: { type: Number, min: 0, max: 1e9 },
    max: { type: Number, min: 0, max: 1e9 },
    currency: { type: String, enum: CURRENCIES, default: 'INR' },
    period: { type: String, enum: PERIODS, default: 'year' },
  },
  { _id: false },
);

compensationSchema.path('max').validate(function (value) {
  return value == null || this.min == null || value >= this.min;
}, 'compensation.max must be greater than or equal to compensation.min');

const applicationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
    companyKey: { type: String, trim: true },
    role: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
    roleKey: { type: String, trim: true },
    jobType: { type: String, enum: JOB_TYPES, default: 'full-time' },
    workMode: { type: String, enum: WORK_MODES, default: 'onsite' },
    location: { type: String, trim: true, maxlength: 100 },
    jobUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      validate: {
        validator: (value) => value == null || /^https?:\/\//i.test(value),
        message: 'jobUrl must start with http:// or https://',
      },
    },
    source: { type: String, enum: SOURCES, default: 'other' },
    // default: undefined, not {} -- otherwise Mongoose would create an empty subdocument
    // (with currency/period defaults already filled in) for every application.
    compensation: { type: compensationSchema, default: undefined },
    status: { type: String, enum: STATUSES, default: 'applied' },
    appliedOn: {
      ...dateOnly,
      required: function () {
        return this.status !== 'wishlist';
      },
    },
    nextFollowUpOn: {
      ...dateOnly,
      validate: {
        validator: function (value) {
          return value == null || this.appliedOn == null || value >= this.appliedOn;
        },
        message: 'nextFollowUpOn must be on or after appliedOn',
      },
    },
    notes: { type: String, trim: true, maxlength: 2000 },
    interviews: { type: [interviewSchema], default: [] },
    statusHistory: { type: [historySchema], default: [] },
    archivedAt: { type: Date, default: null },
    isActive: Boolean,
  },
  {
    timestamps: true,
    toJSON: {
      // Same allow-list as user.model.js. `user`, companyKey and roleKey are internal
      // (search/ownership only) and are never sent to the client.
      transform: (application) => ({
        id: application.id,
        company: application.company,
        role: application.role,
        jobType: application.jobType,
        workMode: application.workMode,
        location: application.location,
        jobUrl: application.jobUrl,
        source: application.source,
        compensation: application.compensation
          ? {
              min: application.compensation.min,
              max: application.compensation.max,
              currency: application.compensation.currency,
              period: application.compensation.period,
            }
          : undefined,
        status: application.status,
        appliedOn: formatDateOnly(application.appliedOn),
        nextFollowUpOn: formatDateOnly(application.nextFollowUpOn),
        notes: application.notes,
        interviews: application.interviews.map((interview) => ({
          id: interview.id,
          round: interview.round,
          type: interview.type,
          scheduledAt: interview.scheduledAt,
          durationMins: interview.durationMins,
          outcome: interview.outcome,
          notes: interview.notes,
        })),
        statusHistory: application.statusHistory.map((entry) => ({
          from: entry.from,
          to: entry.to,
          at: entry.at,
          note: entry.note,
        })),
        archivedAt: application.archivedAt,
        isActive: application.isActive,
        createdAt: application.createdAt,
        updatedAt: application.updatedAt,
      }),
    },
  },
);

// Runs on every save(): updateOne/findOneAndUpdate skip this and would leave these stale.
applicationSchema.pre('validate', function () {
  if (typeof this.company === 'string') this.companyKey = normalise(this.company);
  if (typeof this.role === 'string') this.roleKey = normalise(this.role);
  this.isActive = this.archivedAt == null && !FINAL_STATUSES.includes(this.status);
});

applicationSchema.index({ user: 1, archivedAt: 1, status: 1, updatedAt: -1 });
applicationSchema.index({ user: 1, appliedOn: -1 });
applicationSchema.index({ user: 1, isActive: 1, nextFollowUpOn: 1 });
applicationSchema.index({ user: 1, 'interviews.scheduledAt': 1 });
// One active application per company + role per user; a finished one does not block a retry.
applicationSchema.index(
  { user: 1, companyKey: 1, roleKey: 1 },
  { unique: true, partialFilterExpression: { isActive: true } },
);

export const Application = mongoose.model('Application', applicationSchema);
