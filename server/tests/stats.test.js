import { describe, expect, it } from 'vitest';
import { Application } from '../src/models/application.model.js';
import { addDays, formatDateOnly, startOfWeekMonday, todayUTC } from '../src/utils/dates.js';
import { addApplication, signedIn } from './helpers.js';

const URL = '/api/v1/stats/overview';
const day = (offset) => formatDateOnly(addDays(todayUTC(), offset));
const inDays = (days) => new Date(Date.now() + days * 86_400_000).toISOString();

const overview = async (agent) => (await agent.get(URL)).body.data;

// Five visible applications and one archived one, with numbers that can be checked by hand.
async function seed() {
  const agent = await signedIn();
  await addApplication(agent, { company: 'Wish', status: 'wishlist' });
  await addApplication(agent, { company: 'Quiet', appliedOn: day(0), nextFollowUpOn: day(0) });
  const talking = await addApplication(agent, {
    company: 'Talking',
    status: 'screening',
    appliedOn: day(-7),
  });
  await addApplication(agent, { company: 'Offer', status: 'offer', appliedOn: day(-7) });
  await addApplication(agent, { company: 'No', status: 'rejected', appliedOn: day(-100) });
  const hidden = await addApplication(agent, { company: 'Hidden', appliedOn: day(0) });
  await agent.post(`/api/v1/applications/${hidden.id}/archive`);

  const url = `/api/v1/applications/${talking.id}/interviews`;
  for (const [round, scheduledAt] of [
    ['In two days', inDays(2)],
    ['Yesterday', inDays(-1)],
    ['In nine days', inDays(9)],
  ]) {
    await agent.post(url).send({ round, type: 'video', scheduledAt });
  }
  return agent;
}

describe('GET /stats/overview', () => {
  it('counts by status and works out the rates', async () => {
    const data = await overview(await seed());

    expect(data.totals).toMatchObject({ all: 5, active: 4 });
    expect(data.totals.byStatus).toEqual({
      wishlist: 1,
      applied: 1,
      screening: 0,
      interviewing: 1,
      offer: 1,
      accepted: 0,
      rejected: 1,
      withdrawn: 0,
    });
    expect(data.submitted).toBe(4);
    expect(data.responseRate).toBe(75); // Talking, Offer and No answered; Quiet did not
    expect(data.offerRate).toBe(25);
  });

  it('returns eight weeks, oldest first, with empty weeks included', async () => {
    const { weekly } = await overview(await seed());
    const thisWeek = formatDateOnly(startOfWeekMonday(todayUTC()));

    expect(weekly).toHaveLength(8);
    expect(weekly.at(-1)).toEqual({ weekStart: thisWeek, count: 1 });
    expect(weekly.at(-2).count).toBe(2);
    expect(weekly.reduce((sum, week) => sum + week.count, 0)).toBe(3);
  });

  it('lists only pending interviews in the next seven days, and due follow-ups', async () => {
    const data = await overview(await seed());

    expect(data.upcomingInterviews.map((item) => item.interview.round)).toEqual(['In two days']);
    expect(data.followUps).toMatchObject([{ company: 'Quiet', state: 'today' }]);
  });

  it('marks a past follow-up overdue and a near one soon', async () => {
    const agent = await signedIn();
    await addApplication(agent, { company: 'Late', appliedOn: day(-9), nextFollowUpOn: day(-2) });
    await addApplication(agent, { company: 'Near', nextFollowUpOn: day(3) });
    await addApplication(agent, { company: 'Far', nextFollowUpOn: day(4) });

    const { followUps } = await overview(agent);

    expect(followUps.map((item) => [item.company, item.state])).toEqual([
      ['Late', 'overdue'],
      ['Near', 'soon'],
    ]);
  });

  it('gives a new user zeros and null rates, never another user’s data', async () => {
    await seed();
    const data = await overview(await signedIn('ben@example.com'));

    expect(data.totals.all).toBe(0);
    expect(data.responseRate).toBeNull();
    expect(data.offerRate).toBeNull();
    expect(data.weekly.every((week) => week.count === 0)).toBe(true);
    expect(data.upcomingInterviews).toEqual([]);
    expect(data.followUps).toEqual([]);
    expect(await Application.countDocuments()).toBeGreaterThan(0);
  });

  it('matches a hand-checked data set of six applications', async () => {
    const agent = await signedIn();
    await addApplication(agent, { company: 'Wishlist Co', status: 'wishlist' });
    await addApplication(agent, { company: 'Applied Co', appliedOn: day(0) });
    await addApplication(agent, {
      company: 'Screening Co',
      status: 'screening',
      appliedOn: day(-7),
    });
    await addApplication(agent, { company: 'Offer Co', status: 'offer', appliedOn: day(-14) });
    await addApplication(agent, {
      company: 'Rejected Co',
      status: 'rejected',
      appliedOn: day(-21),
    });
    const withdrawn = await addApplication(agent, { company: 'Withdrawn Co', appliedOn: day(0) });
    const statusUrl = `/api/v1/applications/${withdrawn.id}/status`;
    await agent.post(statusUrl).send({ to: 'screening' });
    await agent.post(statusUrl).send({ to: 'withdrawn' });

    const data = await overview(agent);

    expect(data.totals).toMatchObject({ all: 6, active: 4 });
    expect(data.totals.byStatus).toEqual({
      wishlist: 1,
      applied: 1,
      screening: 1,
      interviewing: 0,
      offer: 1,
      accepted: 0,
      rejected: 1,
      withdrawn: 1,
    });
    expect(data.submitted).toBe(5);
    // Responded = Screening, Offer, Rejected and Withdrawn (it passed through screening
    // before withdrawing: statusHistory records it, even though the current status is not
    // in the responded list). Applied never got a reply. 4 / 5 = 80%.
    expect(data.responseRate).toBe(80);
    expect(data.offerRate).toBe(20); // only Offer Co ever reached 'offer'. 1 / 5 = 20%.

    const thisWeek = formatDateOnly(startOfWeekMonday(todayUTC()));
    expect(data.weekly).toHaveLength(8);
    expect(data.weekly.map((week) => week.count)).toEqual([0, 0, 0, 0, 1, 1, 1, 2]);
    expect(data.weekly.at(-1)).toEqual({ weekStart: thisWeek, count: 2 });
  });

  it.each(['today=banana', 'today=2020-01-01', 'user=abc'])('rejects ?%s', async (query) => {
    const agent = await signedIn();

    expect((await agent.get(`${URL}?${query}`)).status).toBe(400);
  });
});
