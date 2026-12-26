import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/ui/States.jsx';
import { useTitle } from '@/hooks/useTitle.js';

export default function NotFoundPage() {
  useTitle('Page not found');
  return (
    <main>
      <EmptyState
        title="Page not found"
        action={
          <Link to="/dashboard" className="underline">
            Go to the dashboard
          </Link>
        }
      />
    </main>
  );
}
