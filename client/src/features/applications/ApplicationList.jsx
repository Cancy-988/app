import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import Avatar from '@/components/ui/Avatar.jsx';
import Button from '@/components/ui/Button.jsx';
import { EmptyState } from '@/components/ui/States.jsx';
import StatusChip from '@/components/ui/StatusChip.jsx';
import { formatDay, localToday } from '@/lib/format.js';

function Pager({ page, limit, total, totalPages, onPage }) {
  const first = (page - 1) * limit + 1;
  return (
    <div className="flex items-center justify-between">
      <p className="text-xs text-muted-foreground">
        {first}–{Math.min(page * limit, total)} of {total}
      </p>
      <div className="flex gap-1">
        <Button
          variant="ghost"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft size={16} />
        </Button>
        <Button
          variant="ghost"
          aria-label="Next page"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight size={16} />
        </Button>
      </div>
    </div>
  );
}

export default function ApplicationList({ data, onPage }) {
  const { items, total, totalPages, page } = data;

  // Reached after deleting the last row of the last page.
  if (items.length === 0) {
    return (
      <EmptyState
        title="This page is empty."
        action={<Button onClick={() => onPage(totalPages)}>Go to the last page</Button>}
      />
    );
  }

  return (
    <>
      <ul className="divide-y divide-border border-y border-border">
        {items.map((item) => (
          <li key={item.id}>
            <Link
              to={`/applications/${item.id}`}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 py-3 hover:bg-muted"
            >
              <Avatar name={item.company} />
              <span className="min-w-0 flex-1 basis-40">
                <span className="block truncate font-semibold">{item.company}</span>
                <span className="block truncate text-muted-foreground">{item.role}</span>
              </span>
              <StatusChip status={item.status} />
              <span className="w-28 text-xs text-muted-foreground">
                {formatDay(item.appliedOn)}
              </span>
              <span className="w-36 text-xs">
                {item.nextFollowUpOn && (
                  <span
                    className={
                      item.nextFollowUpOn < localToday() ? 'text-warn' : 'text-muted-foreground'
                    }
                  >
                    {item.nextFollowUpOn < localToday() ? 'Overdue ' : 'Follow up '}
                    {formatDay(item.nextFollowUpOn)}
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {total > items.length && <Pager {...data} page={page} onPage={onPage} />}
    </>
  );
}
