import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { Spinner } from '../components/ui/Spinner.jsx';

/**
 * Guards private routes until auth state resolves; redirects unauthenticated
 * visitors to /login while preserving their intended destination.
 */
export function ProtectedRoute() {
  const { organization, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" label="Checking session..." />
      </div>
    );
  }

  if (!organization) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
