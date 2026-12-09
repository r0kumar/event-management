import { lazy, Suspense } from 'react';
import { Link, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { AuthProvider } from './context/AuthContext.jsx';
import { useAuth } from './hooks/useAuth.js';
import { ProtectedRoute } from './routes/ProtectedRoute.jsx';
import { Navbar, Sidebar } from './components/ui/Navbar.jsx';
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
const ExploreEventsPage = lazy(() =>
  import('./pages/public/ExploreEventsPage.jsx').then((m) => ({
    default: m.ExploreEventsPage,
  }))
);
const ProfilePage = lazy(() =>
  import('./pages/auth/ProfilePage.jsx').then((m) => ({
    default: m.ProfilePage,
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
  const { organization } = useAuth();

  return (
    <div className="flex min-h-screen bg-bg text-text">
      {organization && <Sidebar />}
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar />
        <div className="flex-1">
          <Outlet />
        </div>
      </div>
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
        icon={<Compass className="h-6 w-6" aria-hidden="true" />}
        title="Page not found"
        description="The page you requested does not exist or may have been moved."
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
            <Route path="/explore" element={<ExploreEventsPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/events" element={<EventsListPage />} />
              <Route path="/events/new" element={<CreateEventPage />} />
              <Route
                path="/events/:eventId/manage"
                element={<ManageEventPage />}
              />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}

export default App;
