import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth.js';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PHONE_REGEX = /^\+?[0-9]{7,15}$/;

const signupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(120, 'Organization name cannot exceed 120 characters'),
    email: z
      .string()
      .trim()
      .email('Please enter a valid email address')
      .max(254, 'Email cannot exceed 254 characters'),
    phone: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || PHONE_REGEX.test(val),
        'Phone must be 7-15 digits with an optional leading +'
      ),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password cannot exceed 128 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    description: z
      .string()
      .trim()
      .max(1000, 'Description cannot exceed 1000 characters'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

export function SignupPage() {
  const { organization, loading, register: registerAccount } = useAuth();
  const navigate = useNavigate();

  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [logoError, setLogoError] = useState('');
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      description: '',
    },
  });

  // Clean up object URLs whenever logo preview changes or unmounts
  useEffect(() => {
    return () => {
      if (logoPreview) {
        URL.revokeObjectURL(logoPreview);
      }
    };
  }, [logoPreview]);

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

  function handleLogoChange(event) {
    const file = event.target.files?.[0];
    setLogoError('');

    if (!file) {
      setLogoFile(null);
      setLogoPreview('');
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setLogoError('Only JPEG, PNG, and WebP images are allowed');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      setLogoError('Logo image must be 2MB or smaller');
      event.target.value = '';
      return;
    }

    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  }

  function clearLogo() {
    setLogoFile(null);
    setLogoPreview('');
    setLogoError('');
  }

  async function onSubmit(values) {
    if (logoError) return;

    try {
      setServerError('');
      const formData = new FormData();
      formData.append('name', values.name);
      formData.append('email', values.email);
      formData.append('phone', values.phone);
      formData.append('password', values.password);
      formData.append('description', values.description);
      if (logoFile) {
        formData.append('logo', logoFile);
      }

      await registerAccount(formData);
      toast.success('Organization account created!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const data = err.response?.data;
      if (Array.isArray(data?.errors)) {
        data.errors.forEach(({ field, message }) => {
          if (field && message) {
            setError(field, { type: 'server', message });
          }
        });
      }
      setServerError(
        data?.message || 'Could not create account. Please check your inputs.'
      );
    }
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">
          Create Organization Account
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Launch event landing pages and collect free registrations.
        </p>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <Input
            label="Organization Name"
            placeholder="Acme Tech Community"
            required
            error={errors.name?.message}
            {...register('name')}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="hello@acme.org"
              required
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Phone"
              type="tel"
              placeholder="+919876543210"
              helperText="Optional, 7-15 digits"
              error={errors.phone?.message}
              {...register('phone')}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              required
              error={errors.password?.message}
              {...register('password')}
            />
            <Input
              label="Confirm Password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter password"
              required
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />
          </div>

          <Input
            label="Organization Description"
            as="textarea"
            rows={3}
            placeholder="Tell attendees briefly about your organization..."
            error={errors.description?.message}
            {...register('description')}
          />

          <div>
            <label
              htmlFor="org-logo"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Organization Logo (optional)
            </label>
            <div className="flex flex-wrap items-center gap-4">
              {logoPreview && (
                <img
                  src={logoPreview}
                  alt="Selected logo preview"
                  className="h-14 w-14 rounded-lg border border-slate-200 object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <input
                  id="org-logo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleLogoChange}
                  className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                />
                <p className="mt-1 text-xs text-slate-500">
                  JPEG, PNG, or WebP up to 2MB.
                </p>
              </div>
              {logoFile && (
                <Button variant="ghost" size="sm" onClick={clearLogo}>
                  Remove
                </Button>
              )}
            </div>
            {logoError && (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {logoError}
              </p>
            )}
          </div>

          <Button
            type="submit"
            loading={isSubmitting}
            className="w-full"
            size="lg"
          >
            Create Account
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-medium text-indigo-600 hover:text-indigo-700"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
