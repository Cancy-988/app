import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States.jsx';
import ApplicationList from '@/features/applications/ApplicationList.jsx';
import Filters from '@/features/applications/Filters.jsx';
import { useApplications } from '@/hooks/useApplications.js';
import { useListParams } from '@/hooks/useListParams.js';
import { useTitle } from '@/hooks/useTitle.js';
import { errorMessage } from '@/lib/api.js';

const addLink = (
  <Link
    to="/applications/new"
    className="inline-flex h-9 items-center rounded-lg bg-foreground px-3 text-[13px] font-medium text-background"
  >
    Add application
  </Link>
);

export default function ApplicationsPage() {
  useTitle('Applications');
  const [params, setParams] = useListParams();
  // Empty filters are left out of the request.
  const query = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== ''));
  const { data, isPending, isError, error, refetch } = useApplications(query);
  const filtered = params.q || params.status || params.jobType || params.workMode;

  let content;
  if (isPending) {
    content = [1, 2, 3, 4, 5].map((row) => <Skeleton key={row} className="mb-2 h-14" />);
  } else if (isError) {
    content = <ErrorState message={errorMessage(error)} onRetry={refetch} />;
  } else if (data.total === 0 && filtered) {
    content = <EmptyState title="Nothing matches these filters." />;
  } else if (data.total === 0) {
    const archived = params.archived === 'true';
    content = (
      <EmptyState
        title={archived ? 'Nothing is archived' : 'No applications yet'}
        action={archived ? null : addLink}
      />
    );
  } else {
    content = <ApplicationList data={data} onPage={(page) => setParams({ page: String(page) })} />;
  }

  return (
    <div className="flex min-h-full flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-[15px] font-semibold">Applications</h1>
        {addLink}
      </div>
      <Filters params={params} setParams={setParams} />
      {content}
    </div>
  );
}
