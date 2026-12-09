import { lazy, Suspense } from 'react';
import { Link, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { useAuth } from './hooks/useAuth.js';
import { ProtectedRoute } from './routes/ProtectedRoute.jsx';
import { Navbar } from './components/ui/Navbar.jsx';
import { Spinner } from './components/ui/Spinner.jsx';
import { EmptyState } from './components/ui/EmptyState.jsx';
import { Button } from './components/ui/Button.jsx';
import { LoginPage } from './pages/auth/LoginPage.jsx';
import { SignupPage } from './pages/auth/SignupPage.jsx';

const DashboardPage = lazy(() =>
  import('./pages/dashboard/DashboardPage.jsx').then((m) => ({
    default: m.DashboardPage,
  }))
);
const EventsListPage = lazy(() =>
  import('./pages/dashboard/EventsListPage.jsx').then((m) => ({
    default: m.EventsListPage,
  }))
);
const CreateEventPage = lazy(() =>
  import('./pages/event/CreateEventPage.jsx').then((m) => ({
    default: m.CreateEventPage,
  }))
);
const ManageEventPage = lazy(() =>
  import('./pages/event/ManageEventPage.jsx').then((m) => ({
    default: m.ManageEventPage,
  }))
);
const PreviewEventPage = lazy(() =>
  import('./pages/event/PreviewEventPage.jsx').then((m) => ({
    default: m.PreviewEventPage,
  }))
);
const PublicEventPage = lazy(() =>
  import('./pages/public/PublicEventPage.jsx').then((m) => ({
    default: m.PublicEventPage,
  }))
);
const ConfirmationPage = lazy(() =>
  import('./pages/public/ConfirmationPage.jsx').then((m) => ({
    default: m.ConfirmationPage,
  }))
);

function PageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Spinner size="lg" label="Loading page..." />
    </div>
  );
}

function OrganizerLayout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <Outlet />
    </div>
  );
}

function HomeRedirect() {
  const { organization, loading } = useAuth();

  if (loading) {
    return <PageLoader />;
  }

  return <Navigate to={organization ? '/dashboard' : '/login'} replace />;
}

function NotFoundPage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <EmptyState
        title="Page not found"
        description="The page you requested does not exist."
        action={
          <Link to="/">
            <Button size="sm">Go Home</Button>
          </Link>
        }
      />
    </main>
  );
}

function App() {
  return (
    <AuthProvider>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Public event landing & registration confirmation (full-bleed, no organizer Navbar) */}
          <Route path="/event/:slug" element={<PublicEventPage />} />
          <Route
            path="/registrations/:registrationId"
            element={<ConfirmationPage />}
          />

          {/* Full-bleed themed owner preview (without organizer Navbar) */}
          <Route element={<ProtectedRoute />}>
            <Route
              path="/events/:eventId/preview"
              element={<PreviewEventPage />}
            />
          </Route>

          {/* Organizer & auth shell with Navbar */}
          <Route element={<OrganizerLayout />}>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/events" element={<EventsListPage />} />
              <Route path="/events/new" element={<CreateEventPage />} />
              <Route
                path="/events/:eventId/manage"
                element={<ManageEventPage />}
              />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}

export default App;
