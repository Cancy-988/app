import mongoose from 'mongoose';
import { STATUSES } from '../constants.js';
import { Application } from '../models/application.model.js';
import { addDays, formatDateOnly, startOfWeekMonday, todayUTC } from '../utils/dates.js';

const WEEKS = 8;
const LIST_LIMIT = 10;
const RESPONDED = ['screening', 'interviewing', 'offer', 'accepted', 'rejected'];

// null, not 0, when there is nothing to divide by: "no applications" is not "0% response".
const percent = (part, whole) => (whole === 0 ? null : Math.round((part / whole) * 100));

const summaryFields = (application) => ({
  applicationId: application.id,
  company: application.company,
  role: application.role,
});

/** All the counting happens in one database query with several pipelines ($facet). */
async function countApplications(userId, firstWeek, lastWeek) {
  const submitted = { status: { $ne: 'wishlist' } };
  const [result] = await Application.aggregate([
    // aggregate() does not cast types the way find() does, hence the explicit ObjectId.
    { $match: { user: new mongoose.Types.ObjectId(userId), archivedAt: null } },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        responded: [
          { $match: { ...submitted, 'statusHistory.to': { $in: RESPONDED } } },
          { $count: 'count' },
        ],
        offered: [{ $match: { ...submitted, 'statusHistory.to': 'offer' } }, { $count: 'count' }],
        weekly: [
          { $match: { ...submitted, appliedOn: { $gte: firstWeek, $lt: addDays(lastWeek, 7) } } },
          {
            $group: {
              _id: { $dateTrunc: { date: '$appliedOn', unit: 'week', startOfWeek: 'monday' } },
              count: { $sum: 1 },
            },
          },
        ],
      },
    },
  ]);
  return result;
}

async function upcomingInterviews(userId, now) {
  const window = { $gte: now, $lte: addDays(now, 7) };
  const applications = await Application.find({
    user: userId,
    isActive: true,
    interviews: { $elemMatch: { scheduledAt: window, outcome: 'pending' } },
  });
  return applications
    .flatMap((application) =>
      application
        .toJSON()
        .interviews.filter(
          (interview) =>
            interview.outcome === 'pending' &&
            interview.scheduledAt >= window.$gte &&
            interview.scheduledAt <= window.$lte,
        )
        .map((interview) => ({ ...summaryFields(application), interview })),
    )
    .sort((a, b) => a.interview.scheduledAt - b.interview.scheduledAt)
    .slice(0, LIST_LIMIT);
}

async function followUps(userId, today) {
  const applications = await Application.find({
    user: userId,
    isActive: true,
    nextFollowUpOn: { $lte: addDays(today, 3) },
  })
    .sort({ nextFollowUpOn: 1, _id: 1 })
    .limit(LIST_LIMIT);

  return applications.map((application) => {
    const due = application.nextFollowUpOn;
    let state = 'soon';
    if (due < today) state = 'overdue';
    else if (due.getTime() === today.getTime()) state = 'today';
    return { ...summaryFields(application), nextFollowUpOn: formatDateOnly(due), state };
  });
}

/** Definitions of every number: docs/04 §6. */
export async function overview(userId, today = todayUTC(), now = new Date()) {
  const lastWeek = startOfWeekMonday(today);
  const firstWeek = addDays(lastWeek, -7 * (WEEKS - 1));

  const [counts, interviews, due] = await Promise.all([
    countApplications(userId, firstWeek, lastWeek),
    upcomingInterviews(userId, now),
    followUps(userId, today),
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((status) => [status, 0]));
  for (const { _id, count } of counts.byStatus) byStatus[_id] = count;

  const all = Object.values(byStatus).reduce((sum, count) => sum + count, 0);
  const submitted = all - byStatus.wishlist;
  const active = all - byStatus.accepted - byStatus.rejected - byStatus.withdrawn;

  const perWeek = new Map(counts.weekly.map(({ _id, count }) => [formatDateOnly(_id), count]));
  const weekly = Array.from({ length: WEEKS }, (unused, index) => {
    const weekStart = formatDateOnly(addDays(firstWeek, 7 * index));
    return { weekStart, count: perWeek.get(weekStart) ?? 0 };
  });

  return {
    totals: { all, active, byStatus },
    submitted,
    responseRate: percent(counts.responded[0]?.count ?? 0, submitted),
    offerRate: percent(counts.offered[0]?.count ?? 0, submitted),
    weekly,
    upcomingInterviews: interviews,
    followUps: due,
  };
}
