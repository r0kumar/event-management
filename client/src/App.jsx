import { Link, Navigate, Route, Routes } from 'react-router-dom';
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

function EventsPlaceholderPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <EmptyState
        title="My Events"
        description="Event creation and event management list will be implemented in Phase 2."
        action={
          <Link to="/dashboard">
            <Button variant="secondary" size="sm">
              Back to Dashboard
            </Button>
          </Link>
        }
      />
    </main>
  );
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
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Navbar />
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/events" element={<EventsPlaceholderPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </AuthProvider>
  );
}

export default App;
