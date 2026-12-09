import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Building2, KeyRound, Save, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { validateImageFile } from '../../utils/fileValidation.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';

const PHONE_REGEX = /^\+?[0-9]{7,15}$/;

const profileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(120, 'Organization name cannot exceed 120 characters'),
    phone: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || PHONE_REGEX.test(val),
        'Phone must be 7-15 digits with optional +'
      ),
    description: z
      .string()
      .trim()
      .max(1000, 'Description cannot exceed 1000 characters'),
    currentPassword: z.string().optional().default(''),
    newPassword: z.string().optional().default(''),
    confirmNewPassword: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.newPassword && data.newPassword.length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['newPassword'],
        message: 'New password must be at least 8 characters',
      });
    }
    if (data.newPassword && !data.currentPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['currentPassword'],
        message: 'Enter your current password to change it',
      });
    }
    if (data.newPassword && data.newPassword !== data.confirmNewPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmNewPassword'],
        message: 'Passwords do not match',
      });
    }
  });

/**
 * Organization account profile & password settings page (/profile).
 */
export function ProfilePage() {
  const { organization, updateProfile } = useAuth();
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [removeLogo, setRemoveLogo] = useState(false);
  const [logoError, setLogoError] = useState('');
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: organization?.name || '',
      phone: organization?.phone || '',
      description: organization?.description || '',
      currentPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    },
  });

  useEffect(() => {
    if (organization) {
      reset({
        name: organization.name || '',
        phone: organization.phone || '',
        description: organization.description || '',
        currentPassword: '',
        newPassword: '',
        confirmNewPassword: '',
      });
      setLogoFile(null);
      setLogoPreview('');
      setRemoveLogo(false);
    }
  }, [organization, reset]);

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  function handleLogoChange(e) {
    const file = e.target.files?.[0];
    setLogoError('');
    if (!file) {
      setLogoFile(null);
      setLogoPreview('');
      return;
    }
    const err = validateImageFile(file);
    if (err) {
      setLogoError(err);
      e.target.value = '';
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    setRemoveLogo(false);
  }

  async function onSubmit(values) {
    if (logoError) return;

    try {
      setServerError('');
      const fd = new FormData();
      fd.append('name', values.name);
      fd.append('phone', values.phone);
      fd.append('description', values.description);
      if (logoFile) {
        fd.append('logo', logoFile);
      } else if (removeLogo) {
        fd.append('removeLogo', 'true');
      }
      if (values.newPassword) {
        fd.append('currentPassword', values.currentPassword);
        fd.append('newPassword', values.newPassword);
      }

      await updateProfile(fd);
      toast.success('Organization profile updated');
    } catch (err) {
      const data = err.response?.data;
      if (Array.isArray(data?.errors)) {
        data.errors.forEach(({ field, message }) => {
          if (field && message) {
            setError(field, { type: 'server', message });
          }
        });
      }
      setServerError(data?.message || 'Failed to update profile.');
    }
  }

  const displayedLogo = logoPreview || (!removeLogo ? organization?.logoUrl : '');

  return (
    <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="Organization Settings"
        subtitle="Manage your organization profile, branding logo, and security credentials."
        backTo="/dashboard"
        backLabel="Back to Dashboard"
      />

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-6">
        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-body text-danger"
          >
            {serverError}
          </div>
        )}

        <section className="rounded-lg border border-border bg-surface p-6 shadow-card">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              {displayedLogo ? (
                <img
                  src={displayedLogo}
                  alt={organization?.name}
                  className="h-14 w-14 rounded-lg border border-border object-cover"
                />
              ) : (
                <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary-soft text-lg font-bold text-primary">
                  <Building2 className="h-6 w-6" aria-hidden="true" />
                </span>
              )}
              <div>
                <h2 className="text-card-title text-text">
                  {organization?.name}
                </h2>
                <p className="text-caption text-text-muted">
                  {organization?.email}
                </p>
              </div>
            </div>
            <Badge variant="success">Active Organization</Badge>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Organization Name"
                required
                error={errors.name?.message}
                {...register('name')}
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
                htmlFor="profile-logo"
                className="mb-1.5 block text-body font-medium text-text"
              >
                Organization Logo
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <input
                    id="profile-logo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleLogoChange}
                    className="block w-full text-body text-text-muted file:mr-3 file:rounded-md file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-caption file:font-semibold file:text-primary hover:file:bg-primary/20"
                  />
                  <p className="mt-1 text-caption text-text-muted">
                    JPEG, PNG, or WebP up to 2MB.
                  </p>
                </div>
                {displayedLogo && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-danger hover:bg-danger-soft hover:text-danger"
                    onClick={() => {
                      setLogoFile(null);
                      setLogoPreview('');
                      setRemoveLogo(true);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove Logo</span>
                  </Button>
                )}
              </div>
              {logoError && (
                <p role="alert" className="mt-1 text-caption text-danger">
                  {logoError}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-6 shadow-card">
          <div className="mb-4 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-card-title text-text">Change Password</h2>
          </div>
          <p className="mb-4 text-caption text-text-muted">
            Leave blank if you do not want to update your password.
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Current Password"
              type="password"
              autoComplete="current-password"
              error={errors.currentPassword?.message}
              {...register('currentPassword')}
            />
            <Input
              label="New Password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 chars"
              error={errors.newPassword?.message}
              {...register('newPassword')}
            />
            <Input
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              error={errors.confirmNewPassword?.message}
              {...register('confirmNewPassword')}
            />
          </div>
        </section>

        <div className="flex justify-end">
          <Button type="submit" loading={isSubmitting} size="lg">
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Save Profile</span>
          </Button>
        </div>
      </form>
    </main>
  );
}
