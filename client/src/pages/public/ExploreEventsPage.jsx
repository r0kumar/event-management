import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CalendarDays,
  Compass,
  MapPin,
  Ticket,
  Video,
} from 'lucide-react';
import { fetchPublicEvents } from '../../api/publicApi.js';
import { formatEventDate } from '../../utils/formatDate.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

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

const STATE_BADGE_MAP = {
  open: { label: 'Open', variant: 'success' },
  not_started: { label: 'Opening Soon', variant: 'warning' },
  ended: { label: 'Ended', variant: 'neutral' },
  sold_out: { label: 'Sold Out', variant: 'danger' },
  closed: { label: 'Closed', variant: 'warning' },
  cancelled: { label: 'Cancelled', variant: 'danger' },
};

/**
 * Public discoverability directory (/explore) listing published events
 * with live search, category/mode filters, and direct registration links.
 */
export function ExploreEventsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [mode, setMode] = useState('all');
  const [page, setPage] = useState(1);

  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadDirectory = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetchPublicEvents({
        search,
        category,
        mode,
        page,
        limit: 12,
      });
      setEvents(res.events || []);
      setPagination(
        res.pagination || { page: 1, limit: 12, total: 0, totalPages: 1 }
      );
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load public events right now.'
      );
    } finally {
      setLoading(false);
    }
  }, [search, category, mode, page]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="Explore Events"
        subtitle="Discover live community events and claim your free registration pass."
      />

      {/* Filter Bar */}
      <div className="mt-6 grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface p-4 shadow-card sm:grid-cols-3 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <Input
            placeholder="Search events by name, topic, or venue..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search public events"
          />
        </div>

        <Select
          aria-label="Filter by category"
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
          aria-label="Filter by mode"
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
      </div>

      {/* Results */}
      <div className="mt-6">
        {loading && (
          <div className="flex min-h-[35vh] items-center justify-center">
            <Spinner size="lg" label="Loading published events..." />
          </div>
        )}

        {!loading && error && (
          <EmptyState
            icon={<AlertCircle className="h-6 w-6" aria-hidden="true" />}
            title="Could not load events"
            description={error}
            action={
              <Button size="sm" onClick={loadDirectory}>
                Retry
              </Button>
            }
          />
        )}

        {!loading && !error && events.length === 0 && (
          <EmptyState
            icon={<Compass className="h-6 w-6" aria-hidden="true" />}
            title="No public events found"
            description={
              search || category !== 'all' || mode !== 'all'
                ? 'Try clearing your search or category filter.'
                : 'No published events are live yet. Check back soon or create one!'
            }
            action={
              search || category !== 'all' || mode !== 'all' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearchInput('');
                    setSearch('');
                    setCategory('all');
                    setMode('all');
                    setPage(1);
                  }}
                >
                  Clear Filters
                </Button>
              ) : null
            }
          />
        )}

        {!loading && !error && events.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => {
                const stateInfo =
                  STATE_BADGE_MAP[event.registrationState] || STATE_BADGE_MAP.open;
                return (
                  <article
                    key={event._id}
                    className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition-shadow hover:shadow-popover"
                  >
                    <Link to={`/event/${event.slug}`} className="relative block h-40 bg-surface-muted">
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
                        <Badge variant={stateInfo.variant}>{stateInfo.label}</Badge>
                      </div>
                    </Link>

                    <div className="flex flex-1 flex-col p-5">
                      <p className="text-caption font-medium text-primary">
                        {event.category} &middot;{' '}
                        {event.mode === 'online' ? 'Online' : 'In-Person'}
                      </p>
                      <Link
                        to={`/event/${event.slug}`}
                        className="mt-1 line-clamp-1 text-subhead font-semibold text-text transition-colors hover:text-primary"
                      >
                        {event.name}
                      </Link>
                      {event.description && (
                        <p className="mt-1.5 line-clamp-2 text-caption text-text-muted">
                          {event.description}
                        </p>
                      )}

                      <div className="mt-3 space-y-1.5 text-caption text-text-muted">
                        <p className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{formatEventDate(event.startAt, event.timezone)}</span>
                        </p>
                        <p className="flex items-center gap-1.5 truncate">
                          {event.mode === 'online' ? (
                            <Video className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span className="truncate">
                            {event.mode === 'online'
                              ? 'Online Event'
                              : event.venue?.name || 'Venue TBD'}
                          </span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Ticket className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {event.totalRemaining > 0
                              ? `${event.totalRemaining} seats remaining`
                              : 'No seats remaining'}
                          </span>
                        </p>
                      </div>

                      <div className="mt-auto border-t border-border pt-4">
                        <Link to={`/event/${event.slug}`}>
                          <Button className="w-full" size="sm">
                            <span>View Event &amp; Register</span>
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {pagination.totalPages > 1 && (
              <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-body text-text-muted shadow-card sm:flex-row">
                <p>
                  Page <span className="font-medium text-text">{pagination.page}</span>{' '}
                  of{' '}
                  <span className="font-medium text-text">
                    {pagination.totalPages}
                  </span>{' '}
                  ({pagination.total} live events)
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
            )}
          </>
        )}
      </div>
    </main>
  );
}
