import { describe, expect, it } from 'vitest';
import { Application } from '../src/models/application.model.js';
import { addDays, startOfWeekMonday, todayUTC } from '../src/utils/dates.js';
import { addApplication, newApplication, PASSWORD, signedIn } from './helpers.js';

const URL = '/api/v1/applications';
const today = () => todayUTC().toISOString().slice(0, 10);

const full = {
  company: '  Acme Cloud ',
  role: 'Backend intern',
  jobType: 'internship',
  workMode: 'hybrid',
  location: 'Bengaluru',
  jobUrl: 'https://careers.example.com/a?b=c',
  source: 'referral',
  compensation: { min: 25000, max: 30000, currency: 'INR', period: 'month' },
  status: 'applied',
  appliedOn: '2026-12-01',
  nextFollowUpOn: '2026-12-28',
  notes: 'Referred by a senior.',
};

describe('create and read', () => {
  it('needs only company and role, and fills the defaults', async () => {
    const agent = await signedIn();
    const application = await addApplication(agent);

    expect(application).toMatchObject({
      status: 'applied',
      jobType: 'full-time',
      workMode: 'onsite',
      source: 'other',
      appliedOn: today(),
      isActive: true,
      statusHistory: [{ from: null, to: 'applied' }],
    });
    expect(application).not.toHaveProperty('user');
    expect(application).not.toHaveProperty('companyKey');
  });

  it('keeps every field, trimmed, with dates unchanged', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent, full);
    const response = await agent.get(`${URL}/${id}`);

    expect(response.body.data).toMatchObject({ ...full, company: 'Acme Cloud' });
  });

  it('needs no applied date on the wishlist', async () => {
    const agent = await signedIn();
    const application = await addApplication(agent, { status: 'wishlist', location: '' });

    expect(application.appliedOn).toBeNull();
    expect(application.location).toBeUndefined();
  });

  it('does not store a follow-up on a finished application', async () => {
    const agent = await signedIn();
    const application = await addApplication(agent, {
      status: 'rejected',
      appliedOn: '2026-12-01',
      nextFollowUpOn: '2026-12-20',
    });

    expect(application.nextFollowUpOn).toBeNull();
    expect(application.isActive).toBe(false);
  });
});

describe('edit', () => {
  it('changes only what is sent', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent, full);

    const response = await agent.patch(`${URL}/${id}`).send({ role: 'Platform intern' });

    expect(response.body.data).toMatchObject({ role: 'Platform intern', location: 'Bengaluru' });
    expect((await Application.findById(id)).roleKey).toBe('platform intern');
  });

  it('clears a field sent empty', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent, full);

    const response = await agent
      .patch(`${URL}/${id}`)
      .send({ location: '', nextFollowUpOn: null, compensation: null });

    expect(response.status).toBe(200);
    expect(response.body.data.location).toBeUndefined();
    expect(response.body.data.compensation).toBeUndefined();
    expect(response.body.data.nextFollowUpOn).toBeNull();
  });

  it('checks a new follow-up against the stored applied date', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent, full);

    const response = await agent.patch(`${URL}/${id}`).send({ nextFollowUpOn: '2026-11-01' });

    expect(response.status).toBe(400);
    expect(response.body.errors[0].field).toBe('nextFollowUpOn');
  });

  it('refuses to change an archived application', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent);
    // The archive endpoint does not exist yet, so set the field directly.
    const stored = await Application.findById(id);
    stored.archivedAt = new Date();
    await stored.save();

    const response = await agent.patch(`${URL}/${id}`).send({ notes: 'x' });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('ARCHIVED');
  });
});

describe('delete', () => {
  it('removes it, and a second delete is 404', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent);

    expect((await agent.delete(`${URL}/${id}`)).status).toBe(200);
    expect((await agent.delete(`${URL}/${id}`)).status).toBe(404);
    expect((await agent.get(`${URL}/${id}`)).status).toBe(404);
  });

  it('happens to all applications when the account is deleted, and only to them', async () => {
    const agent = await signedIn();
    const other = await signedIn('ben@example.com');
    await addApplication(agent);
    await addApplication(other);

    await agent.delete('/api/v1/auth/me').send({ password: PASSWORD });

    const left = await Application.find().lean();
    expect(left.map((item) => String(item.user))).toEqual([other.userId]);
  });
});

describe('duplicates', () => {
  it('refuses the same company and role in other case and spacing', async () => {
    const agent = await signedIn();
    const first = await addApplication(agent);

    const response = await agent
      .post(URL)
      .send(newApplication({ company: ' acme   CLOUD ', role: 'BACKEND intern' }));

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('DUPLICATE_APPLICATION');
    expect(response.body.meta.existingId).toBe(first.id);
    expect(await Application.countDocuments()).toBe(1);
  });

  it('allows another role, another user, and a retry after a finished one', async () => {
    const agent = await signedIn();
    const other = await signedIn('ben@example.com');
    await addApplication(agent, { status: 'rejected' });

    await addApplication(agent);
    await addApplication(agent, { role: 'Frontend intern' });
    await addApplication(other);

    expect(await Application.countDocuments()).toBe(4);
  });

  it('refuses an edit that would create a duplicate', async () => {
    const agent = await signedIn();
    await addApplication(agent);
    const { id } = await addApplication(agent, { role: 'Frontend intern' });

    const response = await agent.patch(`${URL}/${id}`).send({ role: 'backend intern' });

    expect(response.status).toBe(409);
  });

  it('lets only one of two simultaneous creates through', async () => {
    const agent = await signedIn();
    const create = () => agent.post(URL).send(newApplication());

    const results = await Promise.all([create(), create()]);

    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(await Application.countDocuments()).toBe(1);
  });
});

describe('ownership', () => {
  it('answers 404 for another user and changes nothing', async () => {
    const owner = await signedIn();
    const intruder = await signedIn('ben@example.com');
    const { id } = await addApplication(owner);

    const results = [
      await intruder.get(`${URL}/${id}`),
      await intruder.patch(`${URL}/${id}`).send({ notes: 'mine now' }),
      await intruder.delete(`${URL}/${id}`),
    ];

    expect(results.map((result) => result.status)).toEqual([404, 404, 404]);
    const stored = await Application.findById(id);
    expect(stored.notes).toBeUndefined();
  });

  it('answers INVALID_ID for a malformed id', async () => {
    const agent = await signedIn();
    const response = await agent.get(`${URL}/not-an-id`);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_ID');
  });
});

describe('date helpers', () => {
  it('finds the Monday of a week across a year boundary', () => {
    const monday = startOfWeekMonday(new Date('2027-01-03')); // a Sunday

    expect(monday.toISOString().slice(0, 10)).toBe('2026-12-28');
    expect(addDays(monday, 7).toISOString().slice(0, 10)).toBe('2027-01-04');
  });
});
