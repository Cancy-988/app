import { describe, expect, it } from 'vitest';
import { Application } from '../src/models/application.model.js';
import { addApplication, signedIn } from './helpers.js';

const URL = '/api/v1/applications';
const round = {
  round: 'Technical round 1',
  type: 'video',
  scheduledAt: '2026-12-30T16:00:00+05:30',
};

describe('archiving', () => {
  it('is idempotent: archiving twice both return 200 with the same archivedAt', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent);

    const first = await agent.post(`${URL}/${id}/archive`);
    const second = await agent.post(`${URL}/${id}/archive`);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.body.data.archivedAt).toBe(second.body.data.archivedAt);
    expect(first.body.data.isActive).toBe(false);
  });
});

describe('read-only guard', () => {
  it('blocks edit, status change and adding an interview with 409 ARCHIVED', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent);
    await agent.post(`${URL}/${id}/archive`);

    const results = await Promise.all([
      agent.patch(`${URL}/${id}`).send({ notes: 'x' }),
      agent.post(`${URL}/${id}/status`).send({ to: 'screening' }),
      agent.post(`${URL}/${id}/interviews`).send(round),
    ]);

    expect(results.map((response) => response.status)).toEqual([409, 409, 409]);
    expect(results.map((response) => response.body.code)).toEqual([
      'ARCHIVED',
      'ARCHIVED',
      'ARCHIVED',
    ]);
  });

  it('still allows reading and deleting an archived application', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent);
    await agent.post(`${URL}/${id}/archive`);

    expect((await agent.get(`${URL}/${id}`)).status).toBe(200);
    expect((await agent.delete(`${URL}/${id}`)).status).toBe(200);
  });

  it('restoring a non-archived application is a no-op 200', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent);

    const response = await agent.post(`${URL}/${id}/restore`);

    expect(response.status).toBe(200);
    expect(response.body.data.archivedAt).toBeNull();
  });
});

describe('list exclusion', () => {
  it('excludes archived applications from the default list and includes them with archived=true', async () => {
    const agent = await signedIn();
    const kept = await addApplication(agent);
    const archived = await addApplication(agent, { role: 'Other role' });
    await agent.post(`${URL}/${archived.id}/archive`);

    const defaultList = await agent.get(URL);
    const archivedList = await agent.get(URL).query({ archived: 'true' });

    expect(defaultList.body.data.items.map((item) => item.id)).toEqual([kept.id]);
    expect(archivedList.body.data.items.map((item) => item.id)).toEqual([archived.id]);
  });
});

describe('duplicate on restore', () => {
  it('blocks restoring into an existing active duplicate, and leaves it archived', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent);
    await agent.post(`${URL}/${id}/archive`);
    const duplicate = await addApplication(agent); // same company/role; the only active one now

    const response = await agent.post(`${URL}/${id}/restore`);

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('DUPLICATE_APPLICATION');
    expect(response.body.meta.existingId).toBe(duplicate.id);
    expect((await Application.findById(id)).archivedAt).not.toBeNull();
  });

  it('restores cleanly when no active duplicate exists', async () => {
    const agent = await signedIn();
    const { id } = await addApplication(agent);
    await agent.post(`${URL}/${id}/archive`);

    const response = await agent.post(`${URL}/${id}/restore`);

    expect(response.status).toBe(200);
    expect(response.body.data.archivedAt).toBeNull();
    expect(response.body.data.isActive).toBe(true);
  });
});
