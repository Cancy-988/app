import { describe, expect, it } from 'vitest';
import { Application } from '../src/models/application.model.js';
import { addApplication, signedIn } from './helpers.js';

const URL = '/api/v1/applications';
const UNKNOWN_ID = '507f1f77bcf86cd799439011';
const round = {
  round: 'Technical round 1',
  type: 'video',
  scheduledAt: '2026-12-30T16:00:00+05:30',
  durationMins: 60,
};

const interviewsUrl = (id) => `${URL}/${id}/interviews`;

async function withInterview(overrides) {
  const agent = await signedIn();
  const { id } = await addApplication(agent, overrides);
  const response = await agent.post(interviewsUrl(id)).send(round);
  return { agent, id, response, interviewId: response.body.data?.interviews[0].id };
}

describe('adding an interview', () => {
  it.each(['applied', 'screening'])('moves %s to interviewing and records it', async (status) => {
    const { response } = await withInterview({ status });

    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('interviewing');
    expect(response.body.data.statusHistory.at(-1)).toMatchObject({
      from: status,
      to: 'interviewing',
      note: 'Interview added',
    });
    expect(response.body.data.interviews[0]).toMatchObject({
      scheduledAt: '2026-12-30T10:30:00.000Z',
      outcome: 'pending',
    });
  });

  it('leaves an offer as it is', async () => {
    const { response } = await withInterview({ status: 'offer' });

    expect(response.body.data.status).toBe('offer');
  });

  it.each(['wishlist', 'accepted', 'rejected', 'withdrawn'])('is refused on %s', async (status) => {
    const { response } = await withInterview({ status });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('INVALID_STATE');
  });

  it('is refused for an 11th round', async () => {
    const { agent, id } = await withInterview();
    for (let number = 2; number <= 10; number += 1) {
      await agent.post(interviewsUrl(id)).send(round);
    }

    const response = await agent.post(interviewsUrl(id)).send(round);

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('LIMIT_REACHED');
    expect((await Application.findById(id)).interviews).toHaveLength(10);
  });

  it.each([
    ['no round', { round: '' }],
    ['an unknown type', { type: 'chat' }],
    ['a time without a zone', { scheduledAt: '2026-12-30T16:00:00' }],
    ['10 minutes', { durationMins: 10 }],
    ['a forged id', { _id: UNKNOWN_ID }],
  ])('rejects %s', async (label, overrides) => {
    const agent = await signedIn();
    const { id } = await addApplication(agent);

    const response = await agent.post(interviewsUrl(id)).send({ ...round, ...overrides });

    expect(response.status).toBe(400);
    expect((await Application.findById(id)).interviews).toHaveLength(0);
  });
});

describe('changing an interview', () => {
  it('records the outcome and clears the duration', async () => {
    const { agent, id, interviewId } = await withInterview();

    const response = await agent
      .patch(`${interviewsUrl(id)}/${interviewId}`)
      .send({ outcome: 'passed', durationMins: null });

    expect(response.body.data.interviews[0]).toMatchObject({
      outcome: 'passed',
      round: round.round,
    });
    expect(response.body.data.interviews[0].durationMins).toBeUndefined();
  });

  it('deletes it without moving the status back', async () => {
    const { agent, id, interviewId } = await withInterview();

    const response = await agent.delete(`${interviewsUrl(id)}/${interviewId}`);

    expect(response.body.data).toMatchObject({ interviews: [], status: 'interviewing' });
  });

  it('answers 404 for an interview that is not on this application', async () => {
    const { agent, id } = await withInterview();

    const response = await agent.delete(`${interviewsUrl(id)}/${UNKNOWN_ID}`);

    expect(response.status).toBe(404);
  });

  it('answers 404 to another user and changes nothing', async () => {
    const { id, interviewId } = await withInterview();
    const intruder = await signedIn('ben@example.com');

    const results = [
      await intruder.post(interviewsUrl(id)).send(round),
      await intruder.patch(`${interviewsUrl(id)}/${interviewId}`).send({ outcome: 'failed' }),
      await intruder.delete(`${interviewsUrl(id)}/${interviewId}`),
    ];

    expect(results.map((result) => result.status)).toEqual([404, 404, 404]);
    const stored = await Application.findById(id);
    expect(stored.interviews.map((item) => item.outcome)).toEqual(['pending']);
  });

  it('is refused on an archived application', async () => {
    const { agent, id, interviewId } = await withInterview();
    const stored = await Application.findById(id);
    stored.archivedAt = new Date();
    await stored.save();

    const response = await agent.delete(`${interviewsUrl(id)}/${interviewId}`);

    expect(response.body.code).toBe('ARCHIVED');
  });
});
