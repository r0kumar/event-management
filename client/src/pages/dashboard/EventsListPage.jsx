import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertCircle,
  Calendar,
  CalendarDays,
  Copy,
  CopyPlus,
  ExternalLink,
  Eye,
  MapPin,
  Plus,
  Trash2,
  Video,
} from 'lucide-react';
import {
  cancelEvent,
  deleteEvent,
  duplicateEvent,
  fetchEvents,
} from '../../api/eventApi.js';
import { formatEventDate, getEventStatusVariant } from '../../utils/formatDate.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'published', label: 'Published' },
  { key: 'cancelled', label: 'Cancelled' },
];

const CATEGORIES = [
  'all',
  'Conference',
  'Workshop',
  'Meetup',
  'Hackathon',
  'Webinar',
  'Cultural',
  'Sports',
  'General',
];

export function EventsListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = STATUS_TABS.some(
    (t) => t.key === searchParams.get('status')
  )
    ? searchParams.get('status')
    : 'all';

  const [status, setStatus] = useState(initialStatus);
  const [category, setCategory] = useState('all');
  const [mode, setMode] = useState('all');
  const [sort, setSort] = useState('newest');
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
  const [duplicatingId, setDuplicatingId] = useState('');

  useEffect(() => {
    const paramStatus = searchParams.get('status');
    if (paramStatus && STATUS_TABS.some((t) => t.key === paramStatus)) {
      setStatus(paramStatus);
    }
  }, [searchParams]);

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
      const res = await fetchEvents({
        status,
        category: category === 'all' ? '' : category,
        mode,
        sort,
        search,
        page,
        limit: 10,
      });
      setEvents(res.events || []);
      setPagination(
        res.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 }
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }, [status, category, mode, sort, search, page]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  async function handleDuplicate(eventId) {
    try {
      setDuplicatingId(eventId);
      const copy = await duplicateEvent(eventId);
      toast.success('Event duplicated as draft');
      navigate(`/events/${copy._id}/manage`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to duplicate event');
    } finally {
      setDuplicatingId('');
    }
  }

  async function handleCopyLiveUrl(slug) {
    const url = `${window.location.origin}/event/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Public link copied');
    } catch {
      toast.error('Unable to copy link');
    }
  }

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

  function handleStatusSelect(nextStatus) {
    setStatus(nextStatus);
    setPage(1);
    if (nextStatus === 'all') {
      searchParams.delete('status');
    } else {
      searchParams.set('status', nextStatus);
    }
    setSearchParams(searchParams, { replace: true });
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="My Events"
        subtitle="Create drafts, manage event settings, duplicate templates, and track statuses."
        actions={
          <Link to="/events/new">
            <Button>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create Event</span>
            </Button>
          </Link>
        }
      />

      {/* Filters */}
      <div className="mt-6 space-y-3 rounded-lg border border-border bg-surface p-4 shadow-card">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleStatusSelect(tab.key)}
                className={`rounded-md px-3.5 py-1.5 text-body font-medium transition-all ${
                  status === tab.key
                    ? 'bg-primary text-white shadow-primary'
                    : 'border border-border bg-surface text-text-muted hover:bg-surface-hover hover:text-text'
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

        <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-3">
          <Select
            aria-label="Category filter"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'All Categories' : cat}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Mode filter"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Modes</option>
            <option value="offline">In-Person (Offline)</option>
            <option value="online">Virtual (Online)</option>
          </Select>

          <Select
            aria-label="Sort events"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
          >
            <option value="newest">Sort: Newest Created</option>
            <option value="start_asc">Sort: Starting Soonest</option>
            <option value="name_asc">Sort: Name (A–Z)</option>
          </Select>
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
            icon={<AlertCircle className="h-6 w-6" aria-hidden="true" />}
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
            icon={<CalendarDays className="h-6 w-6" aria-hidden="true" />}
            title="No events found"
            description={
              status !== 'all' || category !== 'all' || mode !== 'all' || search
                ? 'Try clearing your filters or search query.'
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
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => {
                const maxCap = Number(event.maxRegistrations || 0);
                const remaining = Number(event.totalRemaining || 0);
                const registered = Math.max(0, maxCap - remaining);
                const pct =
                  maxCap > 0
                    ? Math.min(100, Math.round((registered / maxCap) * 100))
                    : 0;

                return (
                  <article
                    key={event._id}
                    className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition-shadow hover:shadow-popover"
                  >
                    <Link
                      to={`/events/${event._id}/manage`}
                      className="relative block h-36 bg-surface-muted"
                    >
                      {event.bannerUrl ? (
                        <img
                          src={event.bannerUrl}
                          alt={event.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center gap-1 bg-primary-soft text-caption font-medium text-primary">
                          <CalendarDays className="h-6 w-6" aria-hidden="true" />
                          <span>{event.category || 'Event'}</span>
                        </div>
                      )}
                      <div className="absolute right-3 top-3">
                        <Badge variant={getEventStatusVariant(event.status)}>
                          {event.status}
                        </Badge>
                      </div>
                    </Link>

                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/events/${event._id}/manage`}
                          className="line-clamp-1 text-subhead font-semibold text-text transition-colors hover:text-primary"
                        >
                          {event.name}
                        </Link>
                      </div>
                      <p className="mt-1 text-caption font-medium text-primary">
                        {event.category} &middot;{' '}
                        {event.mode === 'online' ? 'Online' : 'Offline'}
                      </p>
                      <p className="mt-2.5 flex items-center gap-1.5 text-caption text-text-muted">
                        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{formatEventDate(event.startAt, event.timezone)}</span>
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 truncate text-caption text-text-muted">
                        {event.mode === 'online' ? (
                          <Video className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">
                          {event.mode === 'online'
                            ? event.onlineLink || 'Online link TBD'
                            : event.venue?.name || 'Venue TBD'}
                        </span>
                      </p>

                      {maxCap > 0 && (
                        <div className="mt-3 space-y-1">
                          <div className="flex justify-between text-caption text-text-muted">
                            <span>{registered} registered</span>
                            <span>{remaining} left</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-pill bg-surface-muted">
                            <div
                              className="h-full rounded-pill bg-primary transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="mt-auto space-y-2 border-t border-border pt-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/events/${event._id}/manage`}
                            className="flex-1"
                          >
                            <Button size="sm" className="w-full">
                              Manage
                            </Button>
                          </Link>

                          <Link to={`/events/${event._id}/preview`}>
                            <Button
                              variant="secondary"
                              size="sm"
                              title="Preview Landing Page"
                              aria-label={`Preview ${event.name}`}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </Link>

                          <Button
                            variant="secondary"
                            size="sm"
                            loading={duplicatingId === event._id}
                            onClick={() => handleDuplicate(event._id)}
                            title="Duplicate as Draft"
                            aria-label={`Duplicate ${event.name}`}
                          >
                            <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {event.slug && event.status === 'published' && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleCopyLiveUrl(event.slug)}
                                >
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Copy Link</span>
                                </Button>
                                <a
                                  href={`/event/${event.slug}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <Button variant="ghost" size="sm">
                                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Live</span>
                                  </Button>
                                </a>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            {event.status !== 'cancelled' && (
                              <Button
                                variant="ghost"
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
                              className="text-danger hover:bg-danger-soft hover:text-danger"
                              onClick={() =>
                                setConfirmAction({ type: 'delete', event })
                              }
                              aria-label={`Delete ${event.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Pagination */}
            <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-body text-text-muted shadow-card sm:flex-row">
              <p>
                Page <span className="font-medium text-text">{pagination.page}</span>{' '}
                of{' '}
                <span className="font-medium text-text">
                  {pagination.totalPages}
                </span>{' '}
                ({pagination.total} events)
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
        <p className="text-body text-text-muted">
          {confirmAction?.type === 'cancel' ? (
            <>
              Are you sure you want to cancel{' '}
              <strong className="text-text">{confirmAction?.event?.name}</strong>?
              Registrations will be closed and attendees visiting the public
              link will see a cancelled banner.
            </>
          ) : (
            <>
              Are you sure you want to delete{' '}
              <strong className="text-text">{confirmAction?.event?.name}</strong>?
              It will be removed from your dashboard and lists.
            </>
          )}
        </p>
      </Modal>
    </main>
  );
}
