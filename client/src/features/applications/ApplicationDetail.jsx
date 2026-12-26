import { Link } from 'react-router-dom';
import Panel from '@/components/ui/Panel.jsx';
import StatusChip from '@/components/ui/StatusChip.jsx';
import { formatDay, formatPay, label } from '@/lib/format.js';
import ApplicationActions from './ApplicationActions.jsx';
import InterviewSection from './InterviewSection.jsx';
import Timeline from './Timeline.jsx';

function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export default function ApplicationDetail({ application }) {
  const facts = [
    ['Applied on', formatDay(application.appliedOn)],
    ['Next follow-up', formatDay(application.nextFollowUpOn)],
    ['Pay', formatPay(application.compensation)],
    ['Source', label(application.source)],
  ];

  return (
    <div className="grid items-start gap-2 xl:grid-cols-[1fr_22rem]">
      <div className="grid gap-2">
        <Panel>
          <p className="mb-2 text-xs text-muted-foreground">
            <Link to="/applications" className="underline">
              Applications
            </Link>{' '}
            / {application.company}
          </p>
          <h1 className="text-xl font-semibold break-words">{application.company}</h1>
          <p className="break-words">{application.role}</p>
          <p className="mt-1 text-muted-foreground">
            {[label(application.workMode), application.location, label(application.jobType)]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {application.jobUrl && (
            <a
              href={application.jobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              {hostOf(application.jobUrl)}
            </a>
          )}
          <div className="my-3">
            <StatusChip status={application.status} />
            {application.archivedAt && (
              <p className="mt-2 text-warn">This application is archived.</p>
            )}
          </div>
          <ApplicationActions application={application} />
        </Panel>
        <InterviewSection application={application} />
        <Panel title="Notes">
          <p className="break-words whitespace-pre-wrap">{application.notes || 'No notes.'}</p>
        </Panel>
      </div>
      <div className="grid gap-2">
        <Panel title="Key facts">
          <dl className="grid grid-cols-[8rem_1fr] gap-y-1">
            {facts.map(([term, value]) => (
              <div key={term} className="contents">
                <dt className="text-muted-foreground">{term}</dt>
                <dd>{value || 'Not set'}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Timeline history={application.statusHistory} />
      </div>
    </div>
  );
}
