// Business rules for applications. Every query is scoped by user, and every change goes
// through doc.save() so the model's hook keeps companyKey, roleKey and isActive right.
import { FINAL_STATUSES } from '../constants.js';
import { Application } from '../models/application.model.js';
import { ApiError } from '../utils/ApiError.js';
import { todayUTC } from '../utils/dates.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import { moveToStatus } from '../utils/history.js';
import { normalise } from '../utils/normalise.js';
import { assertTransition } from '../utils/transitions.js';

// _id breaks ties, so rows with equal values cannot repeat or go missing between pages.
const SORTS = {
  '-updatedAt': { updatedAt: -1, _id: -1 },
  updatedAt: { updatedAt: 1, _id: 1 },
  '-appliedOn': { appliedOn: -1, _id: -1 },
  appliedOn: { appliedOn: 1, _id: 1 },
  company: { companyKey: 1, _id: 1 },
  '-company': { companyKey: -1, _id: -1 },
};

const notFound = () => new ApiError(404, 'Application not found.', { code: 'NOT_FOUND' });

// null means "clear this field"; storing undefined removes it from the document.
const withoutNulls = (fields) =>
  Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value ?? undefined]));

/**
 * @throws {ApiError} NOT_FOUND for an unknown id and for another user's application alike
 */
export async function findOwned(userId, id) {
  const application = await Application.findOne({ _id: id, user: userId });
  if (!application) throw notFound();
  return application;
}

export function assertNotArchived(application) {
  if (application.archivedAt) {
    throw new ApiError(409, 'Restore this application before changing it.', { code: 'ARCHIVED' });
  }
}

/**
 * Saves, turning the unique index's refusal into a readable 409.
 * @throws {ApiError} DUPLICATE_APPLICATION with meta.existingId
 */
export async function saveUnique(application) {
  try {
    return await application.save();
  } catch (error) {
    if (error.code !== 11000) throw error;
    const existing = await Application.exists({
      user: application.user,
      companyKey: application.companyKey,
      roleKey: application.roleKey,
      isActive: true,
      _id: { $ne: application._id },
    });
    throw new ApiError(409, `You are already tracking this role at ${application.company}.`, {
      code: 'DUPLICATE_APPLICATION',
      meta: { existingId: existing?._id },
    });
  }
}

export async function create(userId, body) {
  const fields = withoutNulls(body);
  const application = new Application({ ...fields, user: userId });

  if (application.status !== 'wishlist') application.appliedOn ??= todayUTC();
  if (FINAL_STATUSES.includes(application.status)) application.nextFollowUpOn = undefined;
  application.statusHistory.push({ from: null, to: application.status, at: new Date() });

  return saveUnique(application);
}

export async function update(userId, id, patch) {
  const application = await findOwned(userId, id);
  assertNotArchived(application);

  application.set(withoutNulls(patch));
  if (FINAL_STATUSES.includes(application.status)) application.nextFollowUpOn = undefined;

  return saveUnique(application);
}

/** @throws {ApiError} ARCHIVED, INVALID_TRANSITION, DUPLICATE_APPLICATION (on reopen) */
export async function changeStatus(userId, id, { to, note, appliedOn }) {
  const application = await findOwned(userId, id);
  assertNotArchived(application);

  const from = application.status;
  assertTransition(from, to);

  if (from === 'wishlist') {
    application.appliedOn = appliedOn ?? todayUTC();
    // A follow-up date set back on the wishlist can predate the applied date we just set.
    if (application.nextFollowUpOn && application.nextFollowUpOn < application.appliedOn) {
      application.nextFollowUpOn = undefined;
    }
  }
  moveToStatus(application, to, note);
  if (FINAL_STATUSES.includes(to)) application.nextFollowUpOn = undefined;

  return saveUnique(application);
}

/** Idempotent: archiving an already-archived application just returns it unchanged. */
export async function archive(userId, id) {
  const application = await findOwned(userId, id);
  if (!application.archivedAt) {
    application.archivedAt = new Date();
    await application.save();
  }
  return application;
}

/**
 * Idempotent on an application that is not archived.
 * @throws {ApiError} DUPLICATE_APPLICATION if another active one now exists
 */
export async function restore(userId, id) {
  const application = await findOwned(userId, id);
  if (!application.archivedAt) return application;

  application.archivedAt = null;
  return saveUnique(application);
}

/** Permanent, and allowed on archived applications too. */
export async function remove(userId, id) {
  const { deletedCount } = await Application.deleteOne({ _id: id, user: userId });
  if (deletedCount === 0) throw notFound();
}

export const removeAllForUser = (userId) => Application.deleteMany({ user: userId });

export function buildListFilter(userId, { q, status, jobType, workMode, archived }) {
  const filter = { user: userId, archivedAt: archived ? { $ne: null } : null };
  if (status) filter.status = { $in: status };
  if (jobType) filter.jobType = jobType;
  if (workMode) filter.workMode = workMode;
  if (q) {
    // The keys are already lowercase, so normalising the search text makes it case-insensitive.
    const pattern = new RegExp(escapeRegex(normalise(q)));
    filter.$or = [{ companyKey: pattern }, { roleKey: pattern }];
  }
  return filter;
}

export async function list(userId, query) {
  const { sort, page, limit } = query;
  const filter = buildListFilter(userId, query);
  const [items, total] = await Promise.all([
    // Full documents, not lean(), so the model's toJSON shapes list items like single ones.
    Application.find(filter)
      .select('-statusHistory')
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(filter),
  ]);
  return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
}

const MAX_INTERVIEWS = 10;

const invalidState = (message) => new ApiError(409, message, { code: 'INVALID_STATE' });

async function findWritable(userId, id) {
  const application = await findOwned(userId, id);
  assertNotArchived(application);
  return application;
}

function findInterview(application, interviewId) {
  const interview = application.interviews.id(interviewId);
  if (!interview) throw new ApiError(404, 'Interview not found.', { code: 'NOT_FOUND' });
  return interview;
}

/** @throws {ApiError} INVALID_STATE, LIMIT_REACHED, ARCHIVED */
export async function addInterview(userId, id, body) {
  const application = await findWritable(userId, id);
  if (application.status === 'wishlist') throw invalidState('Mark it applied first.');
  if (FINAL_STATUSES.includes(application.status)) {
    throw invalidState('This application is closed. Reopen it to add an interview.');
  }
  if (application.interviews.length >= MAX_INTERVIEWS) {
    throw new ApiError(409, `An application can have at most ${MAX_INTERVIEWS} interviews.`, {
      code: 'LIMIT_REACHED',
    });
  }

  application.interviews.push(withoutNulls(body));
  if (['applied', 'screening'].includes(application.status)) {
    moveToStatus(application, 'interviewing', 'Interview added');
  }
  return application.save();
}

export async function updateInterview(userId, id, interviewId, patch) {
  const application = await findWritable(userId, id);
  findInterview(application, interviewId).set(withoutNulls(patch));
  return application.save();
}

/** The status stays where it is: deleting a round does not undo having interviewed. */
export async function removeInterview(userId, id, interviewId) {
  const application = await findWritable(userId, id);
  findInterview(application, interviewId).deleteOne();
  return application.save();
}
