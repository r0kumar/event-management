import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { fetchPublicRegistration } from '../../api/publicApi.js';
import { formatEventDate } from '../../utils/formatDate.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

/**
 * Public confirmation page at /registrations/:registrationId
 * displaying copyable registration ID and non-PII event/ticket summary.
 */
export function ConfirmationPage() {
  const { registrationId } = useParams();
  const location = useLocation();
  const initialData = location.state?.registration || null;

  const [registration, setRegistration] = useState(initialData);
  const [loading, setLoading] = useState(!initialData);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadConfirmation() {
      try {
        if (!initialData) setLoading(true);
        const data = await fetchPublicRegistration(registrationId);
        if (active) {
          setRegistration(data);
          setNotFound(false);
        }
      } catch (err) {
        if (active && err.response?.status === 404) {
          setNotFound(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadConfirmation();
    return () => {
      active = false;
    };
  }, [registrationId, initialData]);

  async function handleCopyId() {
    if (!registration?.registrationId) return;
    try {
      await navigator.clipboard.writeText(registration.registrationId);
      setCopied(true);
      toast.success('Registration ID copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Unable to copy automatically');
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Spinner size="lg" label="Loading confirmation..." />
      </div>
    );
  }

  if (notFound || !registration) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center px-4">
        <EmptyState
          title="Registration Not Found"
          description="We could not find a confirmation matching that registration ID."
          action={
            <Link to="/">
              <Button size="sm">Go Home</Button>
            </Link>
          }
          className="w-full"
        />
      </main>
    );
  }

  const evt = registration.event || {};

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="success">Confirmed</Badge>
          {registration.emailSent && (
            <span className="text-xs text-slate-500">
              Confirmation email sent
            </span>
          )}
        </div>

        <h1 className="mt-3 text-2xl font-bold text-slate-900">
          You&apos;re Registered!
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Thank you, <strong className="text-slate-900">{registration.name}</strong>.
          Save your registration ID below for event check-in.
        </p>

        {/* Copyable Registration ID */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3">
          <div>
            <p className="text-xs font-medium text-indigo-900">
              Registration ID
            </p>
            <p className="font-mono text-lg font-bold tracking-wider text-indigo-700">
              {registration.registrationId}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={handleCopyId}>
            {copied ? 'Copied!' : 'Copy ID'}
          </Button>
        </div>

        <dl className="mt-6 divide-y divide-slate-100 text-sm">
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-slate-500">Event</dt>
            <dd className="text-right font-semibold text-slate-900">
              {evt.name}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-slate-500">Ticket</dt>
            <dd className="text-right font-medium text-slate-900">
              {registration.ticketCategoryName}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-slate-500">Starts</dt>
            <dd className="text-right text-slate-800">
              {formatEventDate(evt.startAt, evt.timezone)}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-slate-500">Location</dt>
            <dd className="text-right text-slate-800">
              {evt.mode === 'online'
                ? 'Online Event'
                : evt.venue?.name || 'Venue TBD'}
            </dd>
          </div>
        </dl>

        {evt.slug && (
          <div className="mt-6">
            <Link to={`/event/${evt.slug}`}>
              <Button variant="secondary" className="w-full">
                Back to Event Page
              </Button>
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
