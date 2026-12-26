import { describe, expect, it } from 'vitest';
import * as server from '../../../server/src/constants.js';
import { allowedNext } from '../../../server/src/utils/transitions.js';
import * as client from '../lib/constants.js';

describe('client and server constants', () => {
  it.each([
    'STATUSES',
    'JOB_TYPES',
    'WORK_MODES',
    'SOURCES',
    'CURRENCIES',
    'PERIODS',
    'INTERVIEW_TYPES',
    'INTERVIEW_OUTCOMES',
  ])('agree on %s', (name) => {
    expect(client[name]).toEqual(server[name]);
  });

  it('agree on closed statuses and allowed moves', () => {
    expect(client.CLOSED_STATUSES).toEqual(server.FINAL_STATUSES);
    for (const status of server.STATUSES) {
      expect(client.NEXT_STATUSES[status]).toEqual(allowedNext(status));
    }
  });
});
