import { Link, useParams } from 'react-router-dom';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States.jsx';
import ApplicationDetail from '@/features/applications/ApplicationDetail.jsx';
import { useApplication } from '@/hooks/useApplications.js';
import { useTitle } from '@/hooks/useTitle.js';
import { errorCode, errorMessage } from '@/lib/api.js';

export default function ApplicationDetailPage() {
  const { id } = useParams();
  const { data, isPending, isError, error, refetch } = useApplication(id);
  useTitle(data ? `${data.company} · ${data.role}` : 'Application');

  if (isPending) return <Skeleton className="h-64" />;
  if (isError && ['NOT_FOUND', 'INVALID_ID'].includes(errorCode(error))) {
    return (
      <EmptyState
        title="We couldn't find that application."
        action={
          <Link to="/applications" className="underline">
            Go to applications
          </Link>
        }
      />
    );
  }
  if (isError) return <ErrorState message={errorMessage(error)} onRetry={refetch} />;
  return <ApplicationDetail application={data} />;
}
