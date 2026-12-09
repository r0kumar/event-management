import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { KeyRound, Sparkles } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

const DEMO_EMAIL = 'demo@eventhub.dev';
const DEMO_PASSWORD = 'DemoPass123!';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export function LoginPage() {
  const { organization, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (organization) {
    return <Navigate to="/dashboard" replace />;
  }

  const redirectTo = location.state?.from?.pathname || '/dashboard';

  async function onSubmit(values) {
    try {
      setServerError('');
      await login(values);
      toast.success('Welcome back!');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const message =
        err.response?.data?.message || 'Unable to sign in. Please try again.';
      setServerError(message);
    }
  }

  function fillDemoCredentials() {
    setValue('email', DEMO_EMAIL, { shouldValidate: true });
    setValue('password', DEMO_PASSWORD, { shouldValidate: true });
    setServerError('');
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-10">
      <div className="w-full rounded-lg border border-border bg-surface p-6 shadow-card sm:p-8">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-nav-active text-white shadow-primary">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-page-title text-text">Organization Sign In</h1>
            <p className="text-caption text-text-muted">
              Sign in to manage your events and registrations.
            </p>
          </div>
        </div>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-body text-danger"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="org@example.com"
            required
            error={errors.email?.message}
            {...register('email')}
          />

          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            error={errors.password?.message}
            {...register('password')}
          />

          <Button
            type="submit"
            loading={isSubmitting}
            className="w-full"
            size="lg"
          >
            Sign In
          </Button>
        </form>

        <p className="mt-6 text-center text-body text-text-muted">
          Don&apos;t have an organization account?{' '}
          <Link
            to="/signup"
            className="font-medium text-primary transition-colors hover:text-primary-hover"
          >
            Create one
          </Link>
          {' · '}
          <Link
            to="/explore"
            className="font-medium text-primary transition-colors hover:text-primary-hover"
          >
            Explore public events
          </Link>
        </p>

        {/* Demo account credentials matching server/scripts/seed.js */}
        <div className="mt-5 rounded-md border border-primary/25 bg-primary-soft p-3.5 text-caption text-text">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Demo Credentials</span>
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={fillDemoCredentials}
            >
              Fill Demo
            </Button>
          </div>
          <p className="mt-2 font-mono text-caption text-text">
            Email: {DEMO_EMAIL}
            <br />
            Password: {DEMO_PASSWORD}
          </p>
          <p className="mt-1.5 text-caption text-text-muted">
            Requires <code className="font-mono">server/.env</code> with{' '}
            <code className="font-mono">MONGODB_URI</code> and{' '}
            <code className="font-mono">npm --prefix server run seed</code>.
          </p>
        </div>
      </div>
    </main>
  );
}
