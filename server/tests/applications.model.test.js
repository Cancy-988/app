import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Application } from '../src/models/application.model.js';

const userId = () => new mongoose.Types.ObjectId();

// status defaults to 'applied', which requires appliedOn -- supply one unless a test overrides it.
function makeDoc(overrides = {}) {
  return new Application({
    user: userId(),
    company: 'Acme Cloud',
    role: 'Backend intern',
    appliedOn: '2026-12-01',
    ...overrides,
  });
}

describe('required fields', () => {
  it.each(['user', 'company', 'role'])('rejects a missing %s', async (field) => {
    await expect(makeDoc({ [field]: undefined }).validate()).rejects.toThrow();
  });

  it('requires appliedOn once the status leaves wishlist', async () => {
    const applied = makeDoc({ status: 'applied', appliedOn: undefined });
    await expect(applied.validate()).rejects.toThrow();
  });

  it('does not require appliedOn while the status is wishlist', async () => {
    const wishlist = makeDoc({ status: 'wishlist', appliedOn: undefined });
    await expect(wishlist.validate()).resolves.toBeUndefined();
  });
});

describe('derived keys', () => {
  it('normalises company and role regardless of case or spacing', async () => {
    const doc = makeDoc({ company: '  Acme   CLOUD ', role: 'Backend  Intern' });
    await doc.validate();

    expect(doc.companyKey).toBe('acme cloud');
    expect(doc.roleKey).toBe('backend intern');
  });
});

describe('isActive', () => {
  it.each([
    ['wishlist', true],
    ['applied', true],
    ['screening', true],
    ['interviewing', true],
    ['offer', true],
    ['accepted', false],
    ['rejected', false],
    ['withdrawn', false],
  ])('is %s for status %s', async (status, expected) => {
    const doc = makeDoc({ status, appliedOn: status === 'wishlist' ? undefined : '2026-12-01' });
    await doc.validate();

    expect(doc.isActive).toBe(expected);
  });

  it('is false once archived, regardless of status', async () => {
    const doc = makeDoc({ status: 'applied', archivedAt: new Date() });
    await doc.validate();

    expect(doc.isActive).toBe(false);
  });
});

describe('date round-trip', () => {
  it('returns appliedOn and nextFollowUpOn as the same calendar date that was sent', async () => {
    const doc = makeDoc({ appliedOn: '2026-12-01', nextFollowUpOn: '2026-12-28' });
    await doc.validate();
    const json = doc.toJSON();

    expect(json.appliedOn).toBe('2026-12-01');
    expect(json.nextFollowUpOn).toBe('2026-12-28');
  });
});

describe('duplicate active-application index', () => {
  it('blocks a second active application for the same company and role', async () => {
    const user = userId();
    await makeDoc({ user, company: 'Acme Cloud', role: 'Backend intern' }).save();

    await expect(
      makeDoc({ user, company: 'ACME cloud', role: '  backend INTERN ' }).save(),
    ).rejects.toThrow(/duplicate key/i);
  });

  it('allows a new one after the earlier one is rejected', async () => {
    const user = userId();
    const first = await makeDoc({ user, company: 'Acme Cloud', role: 'Backend intern' }).save();

    first.status = 'rejected';
    await first.save();

    await expect(
      makeDoc({ user, company: 'Acme Cloud', role: 'Backend intern' }).save(),
    ).resolves.toBeDefined();
  });
});

describe('invalid date strings', () => {
  const invalid = ['2026-02-30', 'tomorrow', '12/28/2026', '2026-12-28T10:00:00Z'];

  it.each(invalid)('refuses %s and keeps the saved follow-up date', async (value) => {
    const doc = await makeDoc({ nextFollowUpOn: '2026-12-10' }).save();

    doc.nextFollowUpOn = value;

    await expect(doc.validate()).rejects.toThrow(/nextFollowUpOn must be a valid date/);
    expect(doc.toJSON().nextFollowUpOn).toBe('2026-12-10');
  });

  it('says an invalid appliedOn is invalid, even on a wishlist item', async () => {
    const doc = makeDoc({ status: 'wishlist', appliedOn: 'soon' });

    await expect(doc.validate()).rejects.toThrow(/appliedOn must be a valid date/);
  });

  it.each([null, ''])('still lets %j clear the follow-up date', async (value) => {
    const doc = await makeDoc({ nextFollowUpOn: '2026-12-10' }).save();

    doc.nextFollowUpOn = value;
    await doc.save();

    expect(doc.toJSON().nextFollowUpOn).toBeNull();
  });
});
