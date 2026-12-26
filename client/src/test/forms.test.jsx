import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import ApplicationForm from '../features/applications/ApplicationForm.jsx';
import { toCreatePayload, toFormValues, toUpdatePayload } from '../lib/applicationPayload.js';
import { safeNext } from '../routes/safeNext.js';

const renderForm = (props) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ApplicationForm onCancel={() => {}} {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const save = () => userEvent.click(screen.getByRole('button', { name: 'Save application' }));

describe('ApplicationForm', () => {
  it('shows what is missing and sends nothing', async () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit });

    await save();

    expect(await screen.findByText('Company is required')).toBeInTheDocument();
    expect(screen.getByText('Role is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('puts a server error under its field and keeps what was typed', async () => {
    const error = {
      response: { data: { errors: [{ field: 'company', message: 'Too odd a name' }] } },
    };
    renderForm({ onSubmit: vi.fn().mockRejectedValue(error) });

    await userEvent.type(screen.getByLabelText('Company *'), 'Acme');
    await userEvent.type(screen.getByLabelText('Role *'), 'Intern');
    await save();

    expect(await screen.findByText('Too odd a name')).toBeInTheDocument();
    expect(screen.getByLabelText('Company *')).toHaveValue('Acme');
  });
});

describe('application payloads', () => {
  it('leaves out empty boxes and the applied date of a wishlist item', () => {
    const values = { ...toFormValues(), company: 'Acme', role: 'Intern', status: 'wishlist' };

    expect(toCreatePayload(values)).not.toHaveProperty('appliedOn');
    expect(toCreatePayload(values)).not.toHaveProperty('location');
    expect(toCreatePayload(values)).not.toHaveProperty('compensation');
  });

  it('sends only what changed, with an emptied box as an empty string', () => {
    const values = { ...toFormValues({ company: 'Acme', location: 'Pune' }), location: '' };

    expect(toUpdatePayload(values, { location: true })).toEqual({ location: '' });
  });
});

describe('safeNext', () => {
  it.each(['https://evil.example', '//evil.example', '/\\evil.example', null])(
    'ignores %s',
    (next) => {
      expect(safeNext(next)).toBe('/dashboard');
    },
  );

  it('keeps a path on this site', () => {
    expect(safeNext('/applications?status=offer')).toBe('/applications?status=offer');
  });
});
