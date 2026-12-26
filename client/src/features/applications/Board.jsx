import { useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '@/components/ui/Avatar.jsx';
import Button from '@/components/ui/Button.jsx';
import Modal from '@/components/ui/Modal.jsx';
import { useApplicationAction } from '@/hooks/useApplications.js';
import { api } from '@/lib/api.js';
import { COLUMNS, movesInto } from '@/lib/board.js';
import { NEXT_STATUSES, STATUS_DOTS } from '@/lib/constants.js';
import { formatDay, label, localToday } from '@/lib/format.js';

function Card({ item, onMove, onDragStart, onDragEnd }) {
  const next = NEXT_STATUSES[item.status];
  const overdue = item.nextFollowUpOn && item.nextFollowUpOn < localToday();

  return (
    <li
      draggable={next.length > 0}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', item.id); // Firefox needs data to start a drag
        onDragStart(item);
      }}
      onDragEnd={onDragEnd}
      className={`rounded-lg border border-border bg-card p-2 ${next.length ? 'cursor-grab' : ''}`}
    >
      <Link to={`/applications/${item.id}`} draggable={false} className="flex items-center gap-2">
        <Avatar name={item.company} />
        <span className="min-w-0">
          <span className="block truncate font-semibold">{item.company}</span>
          <span className="block truncate text-xs text-muted-foreground">{item.role}</span>
        </span>
      </Link>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <span aria-hidden="true" className={`size-2 rounded-full ${STATUS_DOTS[item.status]}`} />
        {label(item.status)}
        {item.appliedOn && ` · ${formatDay(item.appliedOn)}`}
      </p>
      {overdue && <p className="text-xs text-warn">Follow-up overdue</p>}
      {/* Dragging needs a mouse, so every move is also possible from this menu. */}
      {next.length > 0 && (
        <select
          aria-label={`Move ${item.company} to`}
          value=""
          onChange={(event) => onMove(item, event.target.value)}
          className="mt-2 h-8 w-full rounded-md border border-border bg-card px-2 text-xs"
        >
          <option value="" disabled>
            Move to…
          </option>
          {next.map((status) => (
            <option key={status} value={status}>
              {label(status)}
            </option>
          ))}
        </select>
      )}
    </li>
  );
}

export default function Board({ data }) {
  const [dragged, setDragged] = useState(null);
  // Set when a card is dropped on "Closed" and there is more than one way to close it.
  const [choice, setChoice] = useState(null);
  const action = useApplicationAction();

  const move = (item, to) => {
    setChoice(null);
    action.mutate({
      request: () =>
        api.post(`/applications/${item.id}/status`, {
          to,
          ...(item.status === 'wishlist' && { appliedOn: localToday() }),
        }),
      message: `${item.company} moved to ${to}`,
    });
  };

  const drop = (column) => {
    const moves = dragged ? movesInto(dragged.status, column) : [];
    if (moves.length === 1) move(dragged, moves[0]);
    if (moves.length > 1) setChoice({ item: dragged, moves });
    setDragged(null);
  };

  return (
    <>
      {data.total > data.items.length && (
        <p className="text-xs text-muted-foreground">
          Showing the {data.items.length} most recently updated. Search to narrow it down.
        </p>
      )}
      <div className="flex snap-x gap-2 overflow-x-auto pb-2">
        {COLUMNS.map((column) => {
          const cards = data.items.filter((item) => column.statuses.includes(item.status));
          const allowed = dragged && movesInto(dragged.status, column).length > 0;
          return (
            <section
              key={column.id}
              aria-label={label(column.id)}
              // preventDefault is what marks a place as able to receive a drop.
              onDragOver={(event) => allowed && event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                drop(column);
              }}
              className={`w-60 shrink-0 snap-start rounded-xl border p-2 ${allowed ? 'border-dashed border-foreground bg-muted' : 'border-border'} ${dragged && !allowed ? 'opacity-50' : ''}`}
            >
              <h2 className="mb-2 px-1 text-[13px] font-semibold">
                {label(column.id)}
                {cards.length > 0 && (
                  <span className="ml-2 font-normal text-muted-foreground">{cards.length}</span>
                )}
              </h2>
              <ul className="grid min-h-24 content-start gap-2">
                {cards.map((item) => (
                  <Card
                    key={item.id}
                    item={item}
                    onMove={move}
                    onDragStart={setDragged}
                    onDragEnd={() => setDragged(null)}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <Modal
        open={choice !== null}
        onClose={() => setChoice(null)}
        title={`Close ${choice?.item.company}`}
        description="How did it end?"
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={() => setChoice(null)}>Cancel</Button>
          {choice?.moves.map((status) => (
            <Button key={status} variant="solid" onClick={() => move(choice.item, status)}>
              {label(status)}
            </Button>
          ))}
        </div>
      </Modal>
    </>
  );
}
