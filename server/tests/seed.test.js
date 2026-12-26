import { describe, expect, it } from 'vitest';
import { DEMO, seedDemoData } from '../scripts/seed.js';
import { Application } from '../src/models/application.model.js';
import { User } from '../src/models/user.model.js';

describe('seed', () => {
  it('creates valid demo data, and running it twice does not double it', async () => {
    await seedDemoData();
    const count = await seedDemoData();

    expect(await User.countDocuments({ email: DEMO.email })).toBe(1);
    expect(await Application.countDocuments()).toBe(count);
    expect(await Application.countDocuments({ archivedAt: { $ne: null } })).toBe(2);
  });
});
