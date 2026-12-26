import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States.jsx';
import { useAuth } from '@/context/auth.js';
import Overview from '@/features/dashboard/Overview.jsx';
import { useStats } from '@/hooks/useApplications.js';
import { useTitle } from '@/hooks/useTitle.js';
import { errorMessage } from '@/lib/api.js';

function greeting(hour) {
  if (hour < 12) return 'Good morning';
  return hour < 17 ? 'Good afternoon' : 'Good evening';
}

export default function DashboardPage() {
  useTitle('Dashboard');
  const { user } = useAuth();
  const { data, isPending, isError, error, refetch } = useStats();

  let content;
  if (isPending) content = <Skeleton className="h-96" />;
  else if (isError) content = <ErrorState message={errorMessage(error)} onRetry={refetch} />;
  else if (data.totals.all === 0) {
    content = (
      <EmptyState
        title="Track your first application"
        action={
          <Link to="/applications/new" className="underline">
            Add application
          </Link>
        }
      >
        Add a role you have applied for, or one you want to apply to.
      </EmptyState>
    );
  } else content = <Overview stats={data} />;

  return (
    <div className="grid gap-2">
      <h1 className="px-1 text-lg font-semibold">
        {greeting(new Date().getHours())}, {user.name}.
      </h1>
      {content}
    </div>
  );
}
