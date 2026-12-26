import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { Application } from '../src/models/application.model.js';
import { addDays, todayUTC } from '../src/utils/dates.js';
import { addApplication, app, newApplication, signedIn } from './helpers.js';

const URL = '/api/v1/applications';
const future = addDays(todayUTC(), 3).toISOString().slice(0, 10);

describe('application input', () => {
  it.each([
    ['no company', { company: undefined }, 'company'],
    ['a company of spaces', { company: '   ' }, 'company'],
    ['a 101-character role', { role: 'r'.repeat(101) }, 'role'],
    ['an unknown job type', { jobType: 'gig' }, 'jobType'],
    ['an unknown status', { status: 'hired' }, 'status'],
    ['a javascript: link', { jobUrl: 'javascript:alert(1)' }, 'jobUrl'],
    ['an ftp link', { jobUrl: 'ftp://example.com' }, 'jobUrl'],
    ['a 501-character link', { jobUrl: `https://example.com/${'a'.repeat(481)}` }, 'jobUrl'],
    ['negative pay', { compensation: { min: -1 } }, 'compensation.min'],
    ['pay as text', { compensation: { min: '5' } }, 'compensation.min'],
    ['max below min', { compensation: { min: 10, max: 5 } }, 'compensation.max'],
    ['an impossible date', { appliedOn: '2026-13-45' }, 'appliedOn'],
    ['another date format', { appliedOn: '12/01/2026' }, 'appliedOn'],
    ['a future applied date', { appliedOn: future }, 'appliedOn'],
    [
      'a follow-up before applying',
      { appliedOn: '2026-12-10', nextFollowUpOn: '2026-12-01' },
      'nextFollowUpOn',
    ],
    ['2001 characters of notes', { notes: 'n'.repeat(2001) }, 'notes'],
    ['another owner', { user: '507f1f77bcf86cd799439011' }, 'user'],
    ['a forged history', { statusHistory: [] }, 'statusHistory'],
    ['isActive', { isActive: false }, 'isActive'],
  ])('rejects %s', async (label, overrides, field) => {
    const agent = await signedIn();

    const response = await agent.post(URL).send(newApplication(overrides));

    expect(response.status).toBe(400);
    expect(response.body.errors.map((error) => error.field)).toContain(field);
    expect(await Application.countDocuments()).toBe(0);
  });

  it('accepts 2000 characters of notes and names with accents', async () => {
    const agent = await signedIn();

    const application = await addApplication(agent, {
      company: 'Société Générale ®',
      notes: 'n'.repeat(2000),
    });

    expect(application.company).toBe('Société Générale ®');
  });

  it.each([
    ['an empty edit', {}],
    ['a status change through edit', { status: 'offer' }],
    ['a forged owner', { user: '507f1f77bcf86cd799439011' }],
  ])('rejects %s', async (label, body) => {
    const agent = await signedIn();
    const { id } = await addApplication(agent);

    const response = await agent.patch(`${URL}/${id}`).send(body);

    expect(response.status).toBe(400);
    expect((await Application.findById(id)).status).toBe('applied');
  });

  it('needs a signed-in user', async () => {
    const response = await request(app).get(`${URL}/507f1f77bcf86cd799439011`);

    expect(response.status).toBe(401);
  });
});
