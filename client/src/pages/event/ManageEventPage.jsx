import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertCircle,
  ArrowLeft,
  ClipboardList,
  CopyPlus,
  ExternalLink,
  Eye,
  LayoutDashboard,
  Palette,
  Ticket,
  Users,
} from 'lucide-react';
import {
  cancelEvent,
  closeEventRegistrations,
  deleteEvent,
  duplicateEvent,
  fetchEvent,
  publishEvent,
  reopenEventRegistrations,
  unpublishEvent,
} from '../../api/eventApi.js';
import { formatEventDate, getEventStatusVariant } from '../../utils/formatDate.js';
import { FormFieldEditor } from '../../components/builder/FormFieldEditor.jsx';
import { LandingPageBuilder } from '../../components/builder/LandingPageBuilder.jsx';
import { TicketEditor } from '../../components/builder/TicketEditor.jsx';
import { EventOverviewTab } from '../../components/dashboard/EventOverviewTab.jsx';
import { ParticipantsTab } from '../../components/dashboard/ParticipantsTab.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'page', label: 'Page', icon: Palette },
  { key: 'form', label: 'Form', icon: ClipboardList },
  { key: 'tickets', label: 'Tickets', icon: Ticket },
  { key: 'participants', label: 'Participants', icon: Users },
];

/**
 * Tabbed Manage Event workspace:
 * Overview | Page | Form | Tickets | Participants
 */
export function ManageEventPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab') || 'overview';
  const activeTab = TABS.some((t) => t.key === rawTab) ? rawTab : 'overview';

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [pendingTab, setPendingTab] = useState(null);

  const [confirmModal, setConfirmModal] = useState(null);
  const [acting, setActing] = useState(false);

  const [lifecycleLoading, setLifecycleLoading] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [publishErrors, setPublishErrors] = useState([]);

  const refreshEventQuietly = useCallback(async () => {
    try {
      const evt = await fetchEvent(eventId);
      setEvent(evt);
    } catch {
      // Ignore quiet background sync errors
    }
  }, [eventId]);

  const loadEvent = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const evt = await fetchEvent(eventId);
      setEvent(evt);
    } catch (err) {
      setError(err.response?.data?.message || 'Event not found.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  function handleEventUpdated(updatedEvent) {
    setEvent(updatedEvent);
    setHasUnsavedChanges(false);
    setPublishErrors([]);
  }

  function handleTabSelect(nextKey) {
    if (nextKey === activeTab) return;
    if (hasUnsavedChanges) {
      setPendingTab(nextKey);
      return;
    }
    setSearchParams({ tab: nextKey });
  }

  function confirmTabSwitch() {
    if (!pendingTab) return;
    setHasUnsavedChanges(false);
    setSearchParams({ tab: pendingTab });
    setPendingTab(null);
  }

  async function handlePublish() {
    try {
      setLifecycleLoading(true);
      setPublishErrors([]);
      const res = await publishEvent(eventId);
      handleEventUpdated(res.event);
      toast.success('Event is now live!');
    } catch (err) {
      const data = err.response?.data;
      if (Array.isArray(data?.errors) && data.errors.length > 0) {
        setPublishErrors(data.errors.map((e) => e.message));
      }
      toast.error(data?.message || 'Event is not ready to publish');
    } finally {
      setLifecycleLoading(false);
    }
  }

  async function handleUnpublish() {
    try {
      setLifecycleLoading(true);
      const res = await unpublishEvent(eventId);
      handleEventUpdated(res.event);
      toast.success('Event moved back to draft (public URL preserved)');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to unpublish event');
      throw err;
    } finally {
      setLifecycleLoading(false);
    }
  }

  async function handleDuplicateEvent() {
    try {
      setDuplicating(true);
      const copy = await duplicateEvent(eventId);
      toast.success('Event duplicated as draft');
      navigate(`/events/${copy._id}/manage`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to duplicate event');
    } finally {
      setDuplicating(false);
    }
  }

  async function handleToggleRegistrations() {
    try {
      setLifecycleLoading(true);
      const res = event.registrationsClosed
        ? await reopenEventRegistrations(eventId)
        : await closeEventRegistrations(eventId);
      handleEventUpdated(res.event);
      toast.success(
        res.event.registrationsClosed
          ? 'Registrations closed'
          : 'Registrations reopened'
      );
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Failed to update registration status'
      );
    } finally {
      setLifecycleLoading(false);
    }
  }

  async function handleConfirmAction() {
    try {
      setActing(true);
      if (confirmModal === 'unpublish') {
        await handleUnpublish();
      } else if (confirmModal === 'cancel') {
        const updated = await cancelEvent(eventId);
        handleEventUpdated(updated);
        toast.success('Event cancelled');
      } else if (confirmModal === 'delete') {
        await deleteEvent(eventId);
        toast.success('Event deleted');
        navigate('/events', { replace: true });
      }
      setConfirmModal(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setActing(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" label="Loading event..." />
      </div>
    );
  }

  if (error || !event) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12">
        <EmptyState
          icon={<AlertCircle className="h-6 w-6" aria-hidden="true" />}
          title="Event unavailable"
          description={error || 'This event could not be found.'}
          action={
            <Link to="/events">
              <Button size="sm">Back to My Events</Button>
            </Link>
          }
        />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-4">
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-body font-medium text-primary transition-colors hover:text-primary-hover"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to My Events</span>
        </Link>
      </div>

      {/* Event Header */}
      <section className="overflow-hidden rounded-lg border border-border bg-surface shadow-card">
        {event.bannerUrl && (
          <img
            src={event.bannerUrl}
            alt={event.name}
            className="h-44 w-full object-cover"
          />
        )}
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-center gap-4">
            {event.logoUrl && (
              <img
                src={event.logoUrl}
                alt={`${event.name} logo`}
                className="h-14 w-14 rounded-lg border border-border object-cover"
              />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-page-title text-text">
                  {event.name}
                </h1>
                <Badge variant={getEventStatusVariant(event.status)}>
                  {event.status}
                </Badge>
              </div>
              <p className="mt-1 text-body text-text-muted">
                {formatEventDate(event.startAt, event.timezone)} &ndash;{' '}
                {formatEventDate(event.endAt, event.timezone)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={duplicating}
              onClick={handleDuplicateEvent}
            >
              <CopyPlus className="h-4 w-4" aria-hidden="true" />
              <span>Duplicate</span>
            </Button>
            <Link to={`/events/${eventId}/preview`}>
              <Button variant="secondary" size="sm">
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>Preview Page</span>
              </Button>
            </Link>
            {event.slug && event.status !== 'draft' && (
              <a
                href={`/event/${event.slug}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button size="sm">
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  <span>Live Page</span>
                </Button>
              </a>
            )}
          </div>
        </div>

        {publishErrors.length > 0 && (
          <div
            role="alert"
            className="mx-6 mb-4 rounded-md border border-danger/30 bg-danger-soft p-4 text-body text-danger"
          >
            <p className="font-semibold">Complete these before publishing:</p>
            <ul className="mt-1 list-disc pl-5 text-caption">
              {publishErrors.map((msg, idx) => (
                <li key={idx}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="border-t border-border px-4 sm:px-6">
          <nav
            className="-mb-px flex gap-2 overflow-x-auto"
            aria-label="Manage event tabs"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleTabSelect(tab.key)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-3 text-body font-medium transition-colors ${
                    isActive
                      ? 'border-primary text-primary'
                      : 'border-transparent text-text-muted hover:border-border-strong hover:text-text'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'overview' && (
          <EventOverviewTab
            event={event}
            lifecycleLoading={lifecycleLoading}
            onPublish={handlePublish}
            onUnpublish={() => setConfirmModal('unpublish')}
            onToggleRegistrations={handleToggleRegistrations}
            onRequestCancel={() => setConfirmModal('cancel')}
            onRequestDelete={() => setConfirmModal('delete')}
            onUpdated={handleEventUpdated}
            onSelectTab={handleTabSelect}
          />
        )}

        {activeTab === 'page' && (
          <LandingPageBuilder
            event={event}
            onUpdated={handleEventUpdated}
            onDirtyChange={setHasUnsavedChanges}
          />
        )}

        {activeTab === 'form' && (
          <FormFieldEditor
            event={event}
            onUpdated={handleEventUpdated}
            onDirtyChange={setHasUnsavedChanges}
          />
        )}

        {activeTab === 'tickets' && (
          <TicketEditor
            event={event}
            onUpdated={handleEventUpdated}
            onDirtyChange={setHasUnsavedChanges}
          />
        )}

        {activeTab === 'participants' && (
          <ParticipantsTab event={event} onEventSync={refreshEventQuietly} />
        )}
      </div>

      {/* Unpublish / Cancel / Delete Confirmation Modal */}
      <Modal
        open={Boolean(confirmModal)}
        onClose={() => !acting && setConfirmModal(null)}
        title={
          confirmModal === 'unpublish'
            ? 'Unpublish Event'
            : confirmModal === 'cancel'
            ? 'Cancel Event'
            : 'Delete Event'
        }
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={acting}
              onClick={() => setConfirmModal(null)}
            >
              Back
            </Button>
            <Button
              variant={confirmModal === 'unpublish' ? 'primary' : 'danger'}
              size="sm"
              loading={acting}
              onClick={handleConfirmAction}
            >
              {confirmModal === 'unpublish'
                ? 'Confirm Unpublish'
                : confirmModal === 'cancel'
                ? 'Confirm Cancel'
                : 'Delete'}
            </Button>
          </>
        }
      >
        <p className="text-body text-text-muted">
          {confirmModal === 'unpublish'
            ? `Moving "${event.name}" back to draft will hide the public page until republished (its /event/${event.slug} URL stays reserved).`
            : confirmModal === 'cancel'
            ? `Cancelling "${event.name}" will prevent future edits and close registrations.`
            : `Deleting "${event.name}" will remove it from your event list and dashboard.`}
        </p>
      </Modal>

      {/* Unsaved Changes Modal when switching tabs */}
      <Modal
        open={Boolean(pendingTab)}
        onClose={() => setPendingTab(null)}
        title="Unsaved Changes"
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPendingTab(null)}
            >
              Stay on Tab
            </Button>
            <Button variant="danger" size="sm" onClick={confirmTabSwitch}>
              Discard &amp; Switch
            </Button>
          </>
        }
      >
        <p className="text-body text-text-muted">
          You have unsaved changes on this builder tab. If you switch now, your
          unsaved edits will be lost.
        </p>
      </Modal>
    </main>
  );
}
