import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  cancelEvent,
  closeEventRegistrations,
  deleteEvent,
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
  { key: 'overview', label: 'Overview' },
  { key: 'page', label: 'Page' },
  { key: 'form', label: 'Form' },
  { key: 'tickets', label: 'Tickets' },
  { key: 'participants', label: 'Participants' },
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
  const [publishErrors, setPublishErrors] = useState([]);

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
    } finally {
      setLifecycleLoading(false);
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
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-4">
        <Link
          to="/events"
          className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          &larr; Back to My Events
        </Link>
      </div>

      {/* Event Header */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {event.bannerUrl && (
          <img
            src={event.bannerUrl}
            alt={event.name}
            className="h-44 w-full object-cover"
          />
        )}
        <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {event.logoUrl && (
              <img
                src={event.logoUrl}
                alt={`${event.name} logo`}
                className="h-14 w-14 rounded-xl border border-slate-200 object-cover"
              />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-bold text-slate-900 sm:text-2xl">
                  {event.name}
                </h1>
                <Badge variant={getEventStatusVariant(event.status)}>
                  {event.status}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {formatEventDate(event.startAt, event.timezone)} &ndash;{' '}
                {formatEventDate(event.endAt, event.timezone)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/events/${eventId}/preview`}>
              <Button variant="secondary" size="sm">
                Preview Page
              </Button>
            </Link>
            {event.slug && event.status !== 'draft' && (
              <a
                href={`/event/${event.slug}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button size="sm">Live Page</Button>
              </a>
            )}
          </div>
        </div>

        {publishErrors.length > 0 && (
          <div
            role="alert"
            className="mx-6 mb-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            <p className="font-semibold">Complete these before publishing:</p>
            <ul className="mt-1 list-disc pl-5 text-xs">
              {publishErrors.map((msg, idx) => (
                <li key={idx}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="border-t border-slate-200 px-4 sm:px-6">
          <nav
            className="-mb-px flex gap-1 overflow-x-auto"
            aria-label="Manage event tabs"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleTabSelect(tab.key)}
                  className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                    isActive
                      ? 'border-indigo-600 text-indigo-600'
                      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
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

        {activeTab === 'participants' && <ParticipantsTab event={event} />}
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
        <p className="text-sm text-slate-600">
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
              Discard & Switch
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          You have unsaved changes on this builder tab. If you switch now, your
          unsaved edits will be lost.
        </p>
      </Modal>
    </main>
  );
}
