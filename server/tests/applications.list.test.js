import { describe, expect, it } from 'vitest';
import { Application } from '../src/models/application.model.js';
import { buildListFilter } from '../src/services/application.service.js';
import { addApplication, signedIn } from './helpers.js';

const URL = '/api/v1/applications';

async function withThree() {
  const agent = await signedIn();
  await addApplication(agent, { company: 'Zeta', role: 'Data intern', appliedOn: '2026-12-03' });
  await addApplication(agent, {
    company: 'acme',
    role: 'Backend intern',
    workMode: 'remote',
    jobType: 'internship',
    status: 'offer',
    appliedOn: '2026-12-01',
  });
  await addApplication(agent, {
    company: 'Mono',
    role: 'Frontend engineer',
    status: 'screening',
    appliedOn: '2026-12-02',
  });
  return agent;
}

const companies = async (agent, query = '') => {
  const response = await agent.get(`${URL}?${query}`);
  return response.body.data.items.map((item) => item.company);
};

describe('list', () => {
  it('returns paging details and leaves out the history', async () => {
    const agent = await withThree();

    const { data } = (await agent.get(URL)).body;

    expect(data).toMatchObject({ page: 1, limit: 10, total: 3, totalPages: 1 });
    expect(data.items[0]).not.toHaveProperty('statusHistory');
  });

  it.each([
    ['q=ACM', ['acme']],
    ['q=engineer', ['Mono']],
    ['status=offer', ['acme']],
    ['status=offer,screening&sort=company', ['acme', 'Mono']],
    ['jobType=internship', ['acme']],
    ['workMode=remote', ['acme']],
    ['sort=company', ['acme', 'Mono', 'Zeta']],
    ['sort=-company', ['Zeta', 'Mono', 'acme']],
    ['sort=appliedOn', ['acme', 'Mono', 'Zeta']],
    ['sort=-appliedOn', ['Zeta', 'Mono', 'acme']],
    ['q=', ['Mono', 'acme', 'Zeta']],
  ])('answers ?%s', async (query, expected) => {
    const agent = await withThree();

    expect(await companies(agent, query)).toEqual(expected);
  });

  it('finds the new company name after an edit, and not the old one', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent, { company: 'Oldname' });

    await agent.patch(`${URL}/${id}`).send({ company: 'Newname' });

    expect(await companies(agent, 'q=newname')).toEqual(['Newname']);
    expect(await companies(agent, 'q=oldname')).toEqual([]);
  });

  it.each(['.*', '(a+)+$', '['])('treats q=%s as plain text', async (q) => {
    const agent = await withThree();

    const response = await agent.get(URL).query({ q });

    expect(response.status).toBe(200);
    expect(response.body.data.total).toBe(0);
  });

  it.each([
    'page=0',
    'page=-1',
    'page=abc',
    'limit=0',
    'limit=1000',
    'sort=password',
    'status=hired',
    'status[$ne]=applied',
    'q[$ne]=x',
    'page=1&page=2',
    `q=${'a'.repeat(101)}`,
    'user=507f1f77bcf86cd799439011',
  ])('rejects ?%s', async (query) => {
    const agent = await signedIn();

    const response = await agent.get(`${URL}?${query}`);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
  });

  it('shows archived ones only when asked', async () => {
    const agent = await withThree();
    const stored = await Application.findOne({ companyKey: 'zeta' });
    stored.archivedAt = new Date();
    await stored.save();

    expect(await companies(agent, 'archived=true')).toEqual(['Zeta']);
    expect(await companies(agent, 'sort=company')).toEqual(['acme', 'Mono']);
  });

  it('never shows another user’s rows, even when searching', async () => {
    await withThree();
    const other = await signedIn('ben@example.com');

    expect(await companies(other, 'q=acme')).toEqual([]);
    expect(await companies(other)).toEqual([]);
  });

  it('walks every page without repeats or gaps when the sort values are equal', async () => {
    const agent = await signedIn();
    for (let number = 0; number < 25; number += 1) {
      await addApplication(agent, { company: `Company ${number}`, appliedOn: '2026-12-01' });
    }

    const ids = [];
    for (const page of [1, 2, 3]) {
      const response = await agent.get(`${URL}?sort=-appliedOn&limit=10&page=${page}`);
      ids.push(...response.body.data.items.map((item) => item.id));
    }
    const beyond = await agent.get(`${URL}?page=9999`);

    expect(new Set(ids).size).toBe(25);
    expect(ids).toHaveLength(25);
    expect(beyond.body.data).toMatchObject({ items: [], total: 25 });
  });

  it('uses an index for the default list, not a full collection scan', async () => {
    const agent = await withThree();
    const filter = buildListFilter(agent.userId, { archived: false });

    const plan = await Application.find(filter).sort({ updatedAt: -1, _id: -1 }).explain();
    const winning = JSON.stringify(plan.queryPlanner.winningPlan);

    expect(winning).toContain('IXSCAN');
    expect(winning).not.toContain('COLLSCAN');
  });
});
