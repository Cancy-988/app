import { CircleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import Button from './Button.jsx';
import Spinner from './Spinner.jsx';

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-md bg-muted ${className}`} />;
}

// Waits a moment before showing, so a fast load does not flicker.
export function PageLoading() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 200);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div role="status" className="flex h-full min-h-40 items-center justify-center">
      {visible && <Spinner size={28} />}
      <span className="sr-only">Loading</span>
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {children && <p className="max-w-sm text-muted-foreground">{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
      <CircleAlert className="text-danger" size={20} aria-hidden="true" />
      <p>{message}</p>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </div>
  );
}
