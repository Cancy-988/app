import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from '@/components/layout/AppShell.jsx';
import { ErrorState, PageLoading } from '@/components/ui/States.jsx';
import { useAuth } from '@/context/auth.js';
import ApplicationDetailPage from '@/pages/ApplicationDetailPage.jsx';
import ApplicationNewPage from '@/pages/ApplicationNewPage.jsx';
import ApplicationsPage from '@/pages/ApplicationsPage.jsx';
import DashboardPage from '@/pages/DashboardPage.jsx';
import LoginPage from '@/pages/LoginPage.jsx';
import NotFoundPage from '@/pages/NotFoundPage.jsx';
import RegisterPage from '@/pages/RegisterPage.jsx';
import SettingsPage from '@/pages/SettingsPage.jsx';
import { ProtectedRoute, PublicOnlyRoute } from '@/routes/Guards.jsx';

export default function App() {
  const { isLoading, isError, retry } = useAuth();

  // Wait for the session check, so a signed-in user never sees the login page flash by.
  if (isLoading) return <PageLoading />;
  if (isError) {
    return (
      <ErrorState
        message="We can't reach the server. Check your connection and try again."
        onRetry={retry}
      />
    );
  }

  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/applications" element={<ApplicationsPage />} />
          <Route path="/applications/new" element={<ApplicationNewPage />} />
          <Route path="/applications/:id" element={<ApplicationDetailPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
