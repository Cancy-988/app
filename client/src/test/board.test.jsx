import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import Board from '../features/applications/Board.jsx';
import { COLUMNS, movesInto } from '../lib/board.js';
import { toCsv } from '../lib/csv.js';

const column = (id) => COLUMNS.find((item) => item.id === id);
const card = { id: '1', company: 'Acme', role: 'Intern', status: 'offer' };

const renderBoard = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Board data={{ items: [card], total: 1 }} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('board moves', () => {
  it('allows a drop only where the status rules do', () => {
    expect(movesInto('applied', column('screening'))).toEqual(['screening']);
    expect(movesInto('offer', column('applied'))).toEqual([]);
    expect(movesInto('offer', column('closed'))).toEqual(['accepted', 'rejected', 'withdrawn']);
    expect(movesInto('rejected', column('applied'))).toEqual(['applied']);
    expect(movesInto('accepted', column('applied'))).toEqual([]);
  });

  it('asks how it ended when a card is dropped on Closed', () => {
    renderBoard();
    const dataTransfer = { setData: () => {} };

    fireEvent.dragStart(screen.getByRole('listitem'), { dataTransfer });
    fireEvent.drop(screen.getByRole('region', { name: 'Closed' }), { dataTransfer });

    expect(screen.getByRole('dialog')).toHaveTextContent('How did it end?');
    expect(screen.getByRole('button', { name: 'Accepted' })).toBeInTheDocument();
  });
});

describe('toCsv', () => {
  it('quotes text and stops a value from running as a formula', () => {
    const csv = toCsv([{ company: '=HYPERLINK("x")', role: 'Dev, "senior"' }]);
    const row = csv.split('\r\n')[1];

    expect(row.startsWith('"\'=HYPERLINK(""x"")","Dev, ""senior""",')).toBe(true);
  });
});
