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
import { DashboardPage } from './pages/dashboard/DashboardPage.jsx';
import { EventsListPage } from './pages/dashboard/EventsListPage.jsx';
import { CreateEventPage } from './pages/event/CreateEventPage.jsx';
import { ManageEventPage } from './pages/event/ManageEventPage.jsx';
import { PreviewEventPage } from './pages/event/PreviewEventPage.jsx';
import { ConfirmationPage } from './pages/public/ConfirmationPage.jsx';
import { PublicEventPage } from './pages/public/PublicEventPage.jsx';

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
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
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
    </AuthProvider>
  );
}

export default App;
