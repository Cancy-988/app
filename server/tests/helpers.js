import request from 'supertest';
import { createApp } from '../src/app.js';

// High limits: one test file makes more requests than a person would in 15 minutes.
export const app = createApp({ apiLimit: 100_000, authLimit: 1000 });

export const PASSWORD = 'secret-123';

/** A signed-in agent that keeps its cookies and sends the CSRF header. */
export async function signedIn(email = 'asha@example.com') {
  const agent = request.agent(app).set('X-Requested-With', 'ApplyTrail');
  const response = await agent
    .post('/api/v1/auth/register')
    .send({ name: 'Asha', email, password: PASSWORD });
  agent.userId = response.body.data.user.id;
  return agent;
}

export const newApplication = (overrides = {}) => ({
  company: 'Acme Cloud',
  role: 'Backend intern',
  ...overrides,
});

export async function addApplication(agent, overrides) {
  const response = await agent.post('/api/v1/applications').send(newApplication(overrides));
  if (response.status !== 201) throw new Error(JSON.stringify(response.body));
  return response.body.data;
}
