// Business rules for applications. Every query is scoped by user, and every change goes
// through doc.save() so the model's hook keeps companyKey, roleKey and isActive right.
import { FINAL_STATUSES } from '../constants.js';
import { Application } from '../models/application.model.js';
import { ApiError } from '../utils/ApiError.js';
import { todayUTC } from '../utils/dates.js';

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

/** Permanent, and allowed on archived applications too. */
export async function remove(userId, id) {
  const { deletedCount } = await Application.deleteOne({ _id: id, user: userId });
  if (deletedCount === 0) throw notFound();
}

export const removeAllForUser = (userId) => Application.deleteMany({ user: userId });
