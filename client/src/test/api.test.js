import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, onSessionExpired } from '../lib/api.js';

const original = api.defaults.adapter;
afterEach(() => {
  api.defaults.adapter = original;
});

// Stands in for the network: the session is expired until /auth/refresh succeeds.
function fakeServer({ refreshWorks }) {
  const calls = [];
  let fresh = false;
  api.defaults.adapter = async (config) => {
    calls.push(config.url);
    const isRefresh = config.url === '/auth/refresh';
    if (isRefresh) fresh = refreshWorks;
    if (fresh) return { data: {}, status: 200, headers: {}, config };
    const response = { status: 401, data: { code: 'UNAUTHENTICATED' } };
    throw Object.assign(new Error('401'), { config, response });
  };
  return calls;
}

const refreshCount = (calls) => calls.filter((url) => url === '/auth/refresh').length;

describe('refresh on 401', () => {
  it('refreshes once for several requests, then repeats them', async () => {
    const calls = fakeServer({ refreshWorks: true });

    const results = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);

    expect(results.map((result) => result.status)).toEqual([200, 200, 200]);
    expect(refreshCount(calls)).toBe(1);
  });

  it('reports an expired session when the refresh fails, without looping', async () => {
    const expired = vi.fn();
    onSessionExpired(expired);
    const calls = fakeServer({ refreshWorks: false });

    await expect(api.get('/a')).rejects.toThrow();

    expect(refreshCount(calls)).toBe(1);
    expect(expired).toHaveBeenCalledOnce();
  });
});
