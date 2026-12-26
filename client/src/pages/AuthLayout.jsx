import { CalendarClock, ChartColumn, ListChecks } from 'lucide-react';

const POINTS = [
  [
    ListChecks,
    'Every application in one place',
    'From wishlist to offer, with only valid next steps.',
  ],
  [CalendarClock, 'Never miss a date', 'Upcoming interviews and overdue follow-ups up front.'],
  [ChartColumn, 'See what is working', 'Response rate, funnel and weekly activity.'],
];

export default function AuthLayout({ title, children }) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="grid w-full max-w-sm overflow-hidden rounded-xl border border-border bg-card lg:max-w-4xl lg:grid-cols-2">
        <div className="hidden flex-col justify-center gap-6 border-r border-border bg-muted p-8 lg:flex">
          <p className="font-display text-2xl font-semibold">Track every application.</p>
          <ul className="grid gap-4">
            {POINTS.map(([Icon, heading, text]) => (
              <li key={heading} className="flex gap-3">
                <Icon size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold">{heading}</p>
                  <p className="text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="p-6 lg:p-8">
          <p className="mb-4 text-lg font-semibold">ApplyTrail</p>
          <h1 className="mb-4 text-base font-semibold">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}
