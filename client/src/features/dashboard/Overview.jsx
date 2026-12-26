import { differenceInCalendarDays, parseISO } from 'date-fns';
import { Activity, BellRing, CalendarClock, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import Panel from '@/components/ui/Panel.jsx';
import { STATUS_DOTS, STATUSES } from '@/lib/constants.js';
import { formatDateTime, formatDay, label } from '@/lib/format.js';

function Figure({ name, value, note, Icon }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2 text-muted-foreground">
        <p className="text-[12.5px]">{name}</p>
        <Icon size={18} aria-hidden="true" />
      </div>
      <p className="font-display text-3xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function dueText({ state, nextFollowUpOn }) {
  if (state === 'today') return 'Today';
  const days = Math.abs(differenceInCalendarDays(parseISO(nextFollowUpOn), new Date()));
  const unit = days === 1 ? 'day' : 'days';
  return state === 'overdue' ? `Overdue by ${days} ${unit}` : `In ${days} ${unit}`;
}

function Funnel({ byStatus }) {
  const rows = STATUSES.filter((status) => byStatus[status] > 0);
  const largest = Math.max(...rows.map((status) => byStatus[status]));
  const total = rows.reduce((sum, status) => sum + byStatus[status], 0);
  return (
    <Panel title="By status">
      <ul>
        {rows.map((status) => (
          <li key={status}>
            <Link
              to={`/applications?status=${status}`}
              className="flex items-center gap-2 rounded-md py-1.5 hover:bg-muted"
            >
              <span aria-hidden="true" className={`size-2 rounded-full ${STATUS_DOTS[status]}`} />
              <span className="w-24">{label(status)}</span>
              <span className="h-1.5 flex-1 rounded-full bg-muted">
                <span
                  className={`block h-full rounded-full ${STATUS_DOTS[status]}`}
                  style={{ width: `${(byStatus[status] / largest) * 100}%` }}
                />
              </span>
              <span className="w-8 text-right tabular-nums">{byStatus[status]}</span>
              <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                {Math.round((byStatus[status] / total) * 100)}%
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Weekly({ weekly }) {
  const largest = Math.max(1, ...weekly.map((week) => week.count));
  return (
    <Panel
      title="Applications per week"
      action={
        <span className="text-xs text-muted-foreground">
          {weekly.reduce((sum, week) => sum + week.count, 0)} in 8 weeks
        </span>
      }
    >
      <ul className="flex h-36 items-end gap-2">
        {weekly.map((week, index) => (
          <li
            key={week.weekStart}
            className="flex h-full flex-1 flex-col items-center justify-end gap-1"
            title={`Week of ${formatDay(week.weekStart)}: ${week.count}`}
          >
            <span aria-hidden="true" className="text-xs tabular-nums">
              {week.count || ''}
            </span>
            <span
              className={`w-full rounded-t ${index === weekly.length - 1 ? 'bg-foreground' : 'bg-muted-foreground/40'}`}
              style={{ height: `${(week.count / largest) * 70}%` }}
            />
            <span className="text-[10px] text-muted-foreground">
              {formatDay(week.weekStart).slice(0, -5)}
            </span>
            <span className="sr-only">
              {week.count} {week.count === 1 ? 'application' : 'applications'}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function ItemList({ title, items, empty, render }) {
  return (
    <Panel title={title}>
      {items.length === 0 && <p className="text-muted-foreground">{empty}</p>}
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <li key={item.interview?.id ?? item.applicationId}>
            <Link to={`/applications/${item.applicationId}`} className="block py-2 hover:bg-muted">
              <p className="truncate font-medium">
                {item.company} · {item.role}
              </p>
              {render(item)}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export default function Overview({ stats }) {
  const { totals, upcomingInterviews, followUps, responseRate, weekly } = stats;
  const due = followUps.filter((item) => item.state !== 'soon').length;

  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Figure
          Icon={Activity}
          name="Active"
          value={totals.active}
          note={`of ${totals.all} tracked`}
        />
        <Figure
          Icon={CalendarClock}
          name="Interviews this week"
          value={upcomingInterviews.length}
          note="next 7 days"
        />
        <Figure Icon={BellRing} name="Follow-ups due" value={due} note="today or overdue" />
        <Figure
          Icon={Trophy}
          name="Offers"
          value={totals.byStatus.offer + totals.byStatus.accepted}
          note={responseRate === null ? 'no responses yet' : `response rate ${responseRate}%`}
        />
      </div>
      <div className="grid items-start gap-2 xl:grid-cols-[1fr_22rem]">
        <div className="grid gap-2">
          <Funnel byStatus={totals.byStatus} />
          <Weekly weekly={weekly} />
        </div>
        <div className="grid gap-2">
          <ItemList
            title="Upcoming interviews"
            items={upcomingInterviews}
            empty="No interviews in the next 7 days."
            render={({ interview }) => (
              <p className="text-xs text-muted-foreground">
                {formatDateTime(interview.scheduledAt)} · {interview.round}
              </p>
            )}
          />
          <ItemList
            title="Follow-ups"
            items={followUps}
            empty="Nothing to follow up."
            render={(item) => (
              <p
                className={`text-xs ${item.state === 'overdue' ? 'text-warn' : 'text-muted-foreground'}`}
              >
                {dueText(item)}
              </p>
            )}
          />
        </div>
      </div>
    </div>
  );
}
