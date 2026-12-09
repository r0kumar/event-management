import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { cancelEvent, deleteEvent, fetchEvents } from '../../api/eventApi.js';
import { formatEventDate, getEventStatusVariant } from '../../utils/formatDate.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'published', label: 'Published' },
  { key: 'cancelled', label: 'Cancelled' },
];

export function EventsListPage() {
  const [status, setStatus] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [confirmAction, setConfirmAction] = useState(null);
  const [acting, setActing] = useState(false);

  // Debounce search input slightly so typing feels smooth
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadEvents = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetchEvents({ status, search, page, limit: 10 });
      setEvents(res.events || []);
      setPagination(
        res.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 }
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }, [status, search, page]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  async function handleConfirmedAction() {
    if (!confirmAction) return;
    try {
      setActing(true);
      if (confirmAction.type === 'cancel') {
        await cancelEvent(confirmAction.event._id);
        toast.success('Event cancelled');
      } else if (confirmAction.type === 'delete') {
        await deleteEvent(confirmAction.event._id);
        toast.success('Event deleted');
      }
      setConfirmAction(null);
      await loadEvents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setActing(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Events</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create drafts, manage event settings, and track statuses.
          </p>
        </div>
        <Link to="/events/new">
          <Button>+ Create Event</Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setStatus(tab.key);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                status === tab.key
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-72">
          <Input
            placeholder="Search by name or category..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search events"
          />
        </div>
      </div>

      {/* Content */}
      <div className="mt-6">
        {loading && (
          <div className="flex min-h-[30vh] items-center justify-center">
            <Spinner size="lg" label="Loading events..." />
          </div>
        )}

        {!loading && error && (
          <EmptyState
            title="Could not load events"
            description={error}
            action={
              <Button size="sm" onClick={loadEvents}>
                Retry
              </Button>
            }
          />
        )}

        {!loading && !error && events.length === 0 && (
          <EmptyState
            title="No events found"
            description={
              status !== 'all' || search
                ? 'Try clearing your filter or search query.'
                : 'Create your first event to start building its registration page.'
            }
            action={
              <Link to="/events/new">
                <Button size="sm">Create Event</Button>
              </Link>
            }
          />
        )}

        {!loading && !error && events.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <article
                  key={event._id}
                  className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="relative h-36 bg-slate-100">
                    {event.bannerUrl ? (
                      <img
                        src={event.bannerUrl}
                        alt={event.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center bg-gradient-to-br from-indigo-50 to-slate-100 text-sm font-medium text-slate-400">
                        {event.category || 'Event'}
                      </div>
                    )}
                    <div className="absolute right-3 top-3">
                      <Badge variant={getEventStatusVariant(event.status)}>
                        {event.status}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="line-clamp-1 text-base font-semibold text-slate-900">
                        {event.name}
                      </h2>
                    </div>
                    <p className="mt-1 text-xs font-medium text-indigo-600">
                      {event.category} &middot;{' '}
                      {event.mode === 'online' ? 'Online' : 'Offline'}
                    </p>
                    <p className="mt-2 text-xs text-slate-600">
                      {formatEventDate(event.startAt, event.timezone)}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {event.mode === 'online'
                        ? event.onlineLink || 'Online link TBD'
                        : event.venue?.name || 'Venue TBD'}
                    </p>

                    <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                      <Link
                        to={`/events/${event._id}/manage`}
                        className="flex-1"
                      >
                        <Button size="sm" className="w-full">
                          Manage
                        </Button>
                      </Link>

                      {event.status !== 'cancelled' && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setConfirmAction({ type: 'cancel', event })
                          }
                        >
                          Cancel
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        onClick={() =>
                          setConfirmAction({ type: 'delete', event })
                        }
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Pagination */}
            <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm text-slate-600 sm:flex-row">
              <p>
                Page <span className="font-medium">{pagination.page}</span> of{' '}
                <span className="font-medium">{pagination.totalPages}</span> (
                {pagination.total} events)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Confirm Cancel / Delete Modal */}
      <Modal
        open={Boolean(confirmAction)}
        onClose={() => !acting && setConfirmAction(null)}
        title={
          confirmAction?.type === 'cancel'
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
              onClick={() => setConfirmAction(null)}
            >
              Keep Event
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={acting}
              onClick={handleConfirmedAction}
            >
              {confirmAction?.type === 'cancel'
                ? 'Confirm Cancel'
                : 'Delete Event'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          {confirmAction?.type === 'cancel' ? (
            <>
              Are you sure you want to cancel{' '}
              <strong className="text-slate-900">
                {confirmAction?.event?.name}
              </strong>
              ? Registrations will be closed and attendees visiting the public
              link will see a cancelled banner.
            </>
          ) : (
            <>
              Are you sure you want to delete{' '}
              <strong className="text-slate-900">
                {confirmAction?.event?.name}
              </strong>
              ? It will be removed from your dashboard and lists.
            </>
          )}
        </p>
      </Modal>
    </main>
  );
}
