import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';

afterEach(() => vi.unstubAllGlobals());

describe('App', () => {
  it('says when the server and database are connected', async () => {
    const body = { success: true, data: { status: 'ok', db: 'connected' } };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: async () => body }));
    render(<App />);

    expect(await screen.findByText('Server and database are connected.')).toBeInTheDocument();
  });

  it('shows a plain message when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    render(<App />);

    expect(await screen.findByText(/can't reach the server/)).toBeInTheDocument();
  });
});
