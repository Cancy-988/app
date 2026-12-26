import { describe, expect, it } from 'vitest';
import { STATUSES } from '../src/constants.js';
import { todayUTC } from '../src/utils/dates.js';
import { addApplication, signedIn } from './helpers.js';

const URL = '/api/v1/applications';
const today = () => todayUTC().toISOString().slice(0, 10);

// Written straight from docs/04 §4, not imported from transitions.js -- a bug in that table
// should not be able to make this test pass for the wrong reason.
const ALLOWED = {
  wishlist: ['applied', 'withdrawn'],
  applied: ['screening', 'interviewing', 'offer', 'rejected', 'withdrawn'],
  screening: ['interviewing', 'offer', 'rejected', 'withdrawn'],
  interviewing: ['offer', 'rejected', 'withdrawn'],
  offer: ['accepted', 'rejected', 'withdrawn'],
  accepted: [],
  rejected: ['applied'],
  withdrawn: ['applied'],
};

const PAIRS = STATUSES.flatMap((from) => STATUSES.map((to) => [from, to]));

async function applicationAt(status) {
  const agent = await signedIn();
  const application = await addApplication(agent, {
    status,
    appliedOn: status === 'wishlist' ? undefined : '2026-12-01',
  });
  return { agent, id: application.id };
}

describe('legal and illegal moves', () => {
  it.each(PAIRS)('%s -> %s', async (from, to) => {
    const { agent, id } = await applicationAt(from);

    const response = await agent.post(`${URL}/${id}/status`).send({ to, note: 'moved' });

    if (ALLOWED[from].includes(to)) {
      expect(response.status).toBe(200);
      expect(response.body.data.status).toBe(to);
      expect(response.body.data.statusHistory.at(-1)).toMatchObject({ from, to, note: 'moved' });
    } else {
      expect(response.status).toBe(409);
      expect(response.body.code).toBe('INVALID_TRANSITION');
    }
  });

  it('says a final status has no further moves', async () => {
    const { agent, id } = await applicationAt('accepted');

    const response = await agent.post(`${URL}/${id}/status`).send({ to: 'applied' });

    expect(response.body.message).toBe(
      'An accepted application is final and cannot change status.',
    );
  });
});

describe('side effects of leaving wishlist', () => {
  it('uses the request appliedOn when given one', async () => {
    const { agent, id } = await applicationAt('wishlist');

    const response = await agent
      .post(`${URL}/${id}/status`)
      .send({ to: 'applied', appliedOn: '2026-01-15' });

    expect(response.body.data.appliedOn).toBe('2026-01-15');
  });

  it("falls back to today's UTC date without one", async () => {
    const { agent, id } = await applicationAt('wishlist');

    const response = await agent.post(`${URL}/${id}/status`).send({ to: 'applied' });

    expect(response.body.data.appliedOn).toBe(today());
  });

  it('clears a follow-up date that is now before the new applied date, instead of failing', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent, {
      status: 'wishlist',
      nextFollowUpOn: '2026-01-01',
    });

    const response = await agent.post(`${URL}/${id}/status`).send({ to: 'applied' });

    expect(response.status).toBe(200);
    expect(response.body.data.nextFollowUpOn).toBeNull();
  });

  it('refuses an appliedOn more than a day in the future, same as create', async () => {
    const { agent, id } = await applicationAt('wishlist');

    const response = await agent
      .post(`${URL}/${id}/status`)
      .send({ to: 'applied', appliedOn: '2030-01-01' });

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe('appliedOn');
  });
});

describe('nextFollowUpOn on final statuses', () => {
  it('is cleared on entering a final status and stays cleared on reopening', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent, {
      appliedOn: '2026-12-01',
      nextFollowUpOn: '2026-12-20',
    });

    const rejected = await agent.post(`${URL}/${id}/status`).send({ to: 'rejected' });
    expect(rejected.body.data.nextFollowUpOn).toBeNull();

    const reopened = await agent.post(`${URL}/${id}/status`).send({ to: 'applied' });
    expect(reopened.body.data.nextFollowUpOn).toBeNull();
  });
});

describe('reopening into a duplicate', () => {
  it('refuses to reopen a finished application into an existing active duplicate', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent, { status: 'rejected' });
    const duplicate = await addApplication(agent); // same company/role; the only active one now

    const response = await agent.post(`${URL}/${id}/status`).send({ to: 'applied' });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('DUPLICATE_APPLICATION');
    expect(response.body.meta.existingId).toBe(duplicate.id);
  });
});

describe('validation and ownership', () => {
  it('rejects an unknown status and an unknown field', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent);

    const results = await Promise.all([
      agent.post(`${URL}/${id}/status`).send({ to: 'nope' }),
      agent.post(`${URL}/${id}/status`).send({ to: 'screening', extra: true }),
    ]);

    expect(results.map((response) => response.status)).toEqual([400, 400]);
  });

  it('answers 404 for another user and changes nothing', async () => {
    const owner = await signedIn();
    const intruder = await signedIn('ben@example.com');
    const { id } = await addApplication(owner);

    const response = await intruder.post(`${URL}/${id}/status`).send({ to: 'screening' });

    expect(response.status).toBe(404);
  });
});
