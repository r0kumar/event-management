import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Check, CheckCircle2, Compass, Copy, Mail } from 'lucide-react';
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
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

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
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Unable to copy automatically');
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <Spinner size="lg" label="Loading confirmation..." />
      </div>
    );
  }

  if (notFound || !registration) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center px-4">
        <EmptyState
          icon={<Compass className="h-6 w-6" aria-hidden="true" />}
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
    <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-12">
      <section className="w-full max-w-lg rounded-lg border border-border bg-surface p-6 shadow-card sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="success">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Confirmed</span>
          </Badge>
          {registration.emailSent && (
            <span className="inline-flex items-center gap-1 text-caption text-text-muted">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Confirmation email sent</span>
            </span>
          )}
        </div>

        <h1 className="mt-3 text-page-title text-text">
          You&apos;re Registered!
        </h1>
        <p className="mt-1 text-body text-text-muted">
          Thank you, <strong className="text-text">{registration.name}</strong>.
          Save your registration ID below for event check-in.
        </p>

        {/* Copyable Registration ID */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/25 bg-primary-soft px-4 py-3">
          <div>
            <p className="text-caption font-medium text-primary">
              Registration ID
            </p>
            <p className="font-mono text-lg font-bold tracking-wider text-primary">
              {registration.registrationId}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={handleCopyId}>
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy ID</span>
              </>
            )}
          </Button>
        </div>

        <dl className="mt-6 divide-y divide-border text-body">
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-text-muted">Event</dt>
            <dd className="text-right font-semibold text-text">{evt.name}</dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-text-muted">Ticket</dt>
            <dd className="text-right font-medium text-text">
              {registration.ticketCategoryName}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-text-muted">Starts</dt>
            <dd className="text-right text-text">
              {formatEventDate(evt.startAt, evt.timezone)}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-text-muted">Location</dt>
            <dd className="text-right text-text">
              {evt.mode === 'online'
                ? 'Online Event'
                : evt.venue?.name || 'Venue TBD'}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          {evt.slug && (
            <Link to={`/event/${evt.slug}`} className="flex-1">
              <Button variant="secondary" className="w-full">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Event Page</span>
              </Button>
            </Link>
          )}
          <Link to="/explore" className="flex-1">
            <Button variant="ghost" className="w-full">
              Explore More Events
            </Button>
          </Link>
        </div>
      </section>
    </main>
  );
}
