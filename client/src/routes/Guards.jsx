import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/auth.js';
import { safeNext } from './safeNext.js';

export function ProtectedRoute() {
  const { user, leftTo } = useAuth();
  const { pathname, search } = useLocation();
  if (user) return <Outlet />;
  // Someone who signed out goes to a clean page, so the next person is not sent to their last one.
  if (leftTo) return <Navigate to={leftTo} replace />;
  return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
}

// Signing in changes `user`, which sends the person on from here.
export function PublicOnlyRoute() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  if (user) return <Navigate to={safeNext(params.get('next'))} replace />;
  return <Outlet />;
}
