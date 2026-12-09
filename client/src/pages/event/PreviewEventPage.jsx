import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertCircle, ArrowLeft, Eye, Send, Ticket } from 'lucide-react';
import { fetchEventPreview, publishEvent } from '../../api/eventApi.js';
import { ClassicTemplate } from '../../components/landing/ClassicTemplate.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

const STATE_LABELS = {
  open: { label: 'Registrations Open', variant: 'success' },
  not_started: { label: 'Not Started Yet', variant: 'warning' },
  ended: { label: 'Registrations Ended', variant: 'neutral' },
  sold_out: { label: 'Sold Out', variant: 'danger' },
  closed: { label: 'Registrations Closed', variant: 'warning' },
  cancelled: { label: 'Event Cancelled', variant: 'danger' },
};

function PreviewRegistrationCard({ event }) {
  const stateInfo = STATE_LABELS[event.registrationState] || STATE_LABELS.open;
  const tickets = event.ticketCategories || [];
  const fields = event.formFields || [];

  return (
    <div className="rounded-lg border border-border bg-surface p-6 text-text shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-card-title text-text">
          <Ticket className="h-5 w-5 text-primary" aria-hidden="true" />
          <span>Registration</span>
        </h2>
        <Badge variant={stateInfo.variant}>{stateInfo.label}</Badge>
      </div>

      <p className="mt-1 text-caption text-text-muted">
        Preview mode — form inputs are disabled until opened on the public
        page.
      </p>

      {/* Ticket Selector Preview */}
      <div className="mt-4 space-y-2">
        <p className="text-caption font-semibold uppercase tracking-wider text-text-muted">
          Tickets
        </p>
        {tickets.length === 0 ? (
          <p className="rounded-md border border-dashed border-border-strong p-3 text-caption text-text-muted">
            No active ticket categories configured yet.
          </p>
        ) : (
          tickets.map((cat) => (
            <div
              key={cat._id}
              className="flex items-center justify-between rounded-md border border-border bg-surface-hover/50 px-3 py-2 text-body"
            >
              <div>
                <p className="font-medium text-text">{cat.name}</p>
                {cat.description && (
                  <p className="text-caption text-text-muted">
                    {cat.description}
                  </p>
                )}
              </div>
              <span className="text-caption font-medium text-text-muted">
                {cat.remaining} / {cat.quantity} left
              </span>
            </div>
          ))
        )}
      </div>

      {/* Form Fields Preview */}
      <div className="mt-5 space-y-3">
        {fields.map((field) => (
          <div key={field.key}>
            <label className="mb-1 block text-caption font-medium text-text">
              {field.label}
              {field.required && <span className="ml-0.5 text-danger">*</span>}
            </label>
            {field.type === 'textarea' ? (
              <textarea
                disabled
                rows={2}
                placeholder={field.placeholder}
                className="block w-full rounded-md border border-border-strong bg-surface-hover px-3 py-1.5 text-body text-text-muted"
              />
            ) : field.type === 'select' ? (
              <select
                disabled
                className="block w-full rounded-md border border-border-strong bg-surface-hover px-3 py-1.5 text-body text-text-muted"
              >
                <option>Select...</option>
                {field.options?.map((opt) => (
                  <option key={opt}>{opt}</option>
                ))}
              </select>
            ) : (
              <input
                disabled
                type="text"
                placeholder={field.placeholder || field.type}
                className="block w-full rounded-md border border-border-strong bg-surface-hover px-3 py-1.5 text-body text-text-muted"
              />
            )}
          </div>
        ))}
      </div>

      <button
        type="button"
        disabled
        className="mt-5 w-full cursor-not-allowed rounded-md px-4 py-2.5 text-body font-medium text-white opacity-70"
        style={{ backgroundColor: 'var(--ev-primary)' }}
      >
        Complete Registration (Preview)
      </button>
    </div>
  );
}

/**
 * Owner-only full-page preview of draft, published, or cancelled events
 * using the shared ClassicTemplate renderer.
 */
export function PreviewEventPage() {
  const { eventId } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [publishing, setPublishing] = useState(false);

  const loadPreview = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const evt = await fetchEventPreview(eventId);
      setEvent(evt);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load preview.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  async function handlePublishFromPreview() {
    try {
      setPublishing(true);
      await publishEvent(eventId);
      toast.success('Event published!');
      await loadPreview();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot publish yet');
    } finally {
      setPublishing(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <Spinner size="lg" label="Loading event preview..." />
      </div>
    );
  }

  if (error || !event) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <EmptyState
          icon={<AlertCircle className="h-6 w-6" aria-hidden="true" />}
          title="Preview unavailable"
          description={error || 'Event not found.'}
          action={
            <Link to={`/events/${eventId}/manage`}>
              <Button size="sm">Back to Manage</Button>
            </Link>
          }
        />
      </main>
    );
  }

  return (
    <div>
      {/* Slim Owner Preview Top Bar */}
      <div className="sticky top-0 z-50 border-b border-border bg-surface/95 px-4 py-2.5 text-text shadow-card backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-caption sm:text-body">
            <Badge variant="warning">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Owner Preview</span>
            </Badge>
            <span className="text-text-muted">
              Status: <strong className="text-text">{event.status}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            {event.status === 'draft' && (
              <Button
                size="sm"
                loading={publishing}
                onClick={handlePublishFromPreview}
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Publish Event</span>
              </Button>
            )}
            <Link to={`/events/${eventId}/manage`}>
              <Button variant="secondary" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to Manage</span>
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <ClassicTemplate
        event={event}
        bannerNotice={
          event.status === 'cancelled'
            ? 'This event has been cancelled.'
            : event.status === 'draft'
            ? 'Draft Preview — This event is not publicly accessible yet.'
            : null
        }
        registrationSlot={<PreviewRegistrationCard event={event} />}
      />
    </div>
  );
}
