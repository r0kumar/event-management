import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CalendarDays,
  ChevronRight,
  Plus,
  Users,
  Zap,
} from 'lucide-react';
import { fetchDashboard } from '../../api/dashboardApi.js';
import { useAuth } from '../../hooks/useAuth.js';
import { formatEventDate, getEventStatusVariant } from '../../utils/formatDate.js';
import { StatCard } from '../../components/dashboard/StatCard.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

function EventSummaryList({ title, events, emptyTitle, emptyDescription }) {
  return (
    <section className="rounded-lg border border-border bg-surface p-5 shadow-card">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-card-title text-text">{title}</h2>
        <Link
          to="/events"
          className="inline-flex items-center gap-0.5 text-caption font-medium text-primary transition-colors hover:text-primary-hover"
        >
          <span>View all</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {events.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-5 w-5" aria-hidden="true" />}
          title={emptyTitle}
          description={emptyDescription}
        />
      ) : (
        <ul className="divide-y divide-border">
          {events.map((event) => {
            const cap = Number(event.maxRegistrations || 0);
            const left = Number(event.totalRemaining || 0);
            const registered = Math.max(0, cap - left);
            return (
              <li
                key={event._id}
                className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
                    <CalendarDays className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <Link
                      to={`/events/${event._id}/manage`}
                      className="block truncate text-body font-semibold text-text transition-colors hover:text-primary"
                    >
                      {event.name}
                    </Link>
                    <p className="mt-0.5 truncate text-caption text-text-muted">
                      {formatEventDate(event.startAt)} &middot;{' '}
                      {event.mode === 'online'
                        ? 'Online'
                        : event.venue?.name || 'Venue TBD'}
                      {cap > 0 && ` · ${registered}/${cap} filled`}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant={getEventStatusVariant(event.status)}>
                    {event.status}
                  </Badge>
                  <Link to={`/events/${event._id}/manage`}>
                    <Button variant="secondary" size="sm">
                      Manage
                    </Button>
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function DashboardPage() {
  const { organization } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetchDashboard();
      setData(res);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to load dashboard overview.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" label="Loading dashboard..." />
      </div>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <EmptyState
          icon={<AlertCircle className="h-6 w-6" aria-hidden="true" />}
          title="Unable to load dashboard"
          description={error}
          action={
            <Button size="sm" onClick={loadDashboard}>
              Try Again
            </Button>
          }
        />
      </main>
    );
  }

  const stats = data?.stats || {
    totalEvents: 0,
    activeEvents: 0,
    totalRegistrations: 0,
  };
  const upcomingEvents = data?.upcomingEvents || [];
  const pastEvents = data?.pastEvents || [];
  const recentRegistrations = data?.recentRegistrations || [];

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title={`${organization?.name} Dashboard`}
        subtitle="Track your events, live capacity, and incoming registrations."
        actions={
          <>
            <Link to="/events">
              <Button variant="secondary">My Events</Button>
            </Link>
            <Link to="/events/new">
              <Button>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create Event</span>
              </Button>
            </Link>
          </>
        }
      />

      {/* Interactive Stat Cards */}
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
        <Link to="/events" className="block focus:outline-none focus:ring-2 focus:ring-primary-soft rounded-lg">
          <StatCard
            label="Total Events"
            value={stats.totalEvents}
            hint="All non-deleted drafts, published & cancelled"
            tone="primary"
            icon={<CalendarDays className="h-5 w-5" aria-hidden="true" />}
          />
        </Link>
        <Link to="/events?status=published" className="block focus:outline-none focus:ring-2 focus:ring-primary-soft rounded-lg">
          <StatCard
            label="Active Events"
            value={stats.activeEvents}
            hint="Published events with end date in the future"
            tone="success"
            icon={<Zap className="h-5 w-5" aria-hidden="true" />}
          />
        </Link>
        <Link to="/events" className="block focus:outline-none focus:ring-2 focus:ring-primary-soft rounded-lg">
          <StatCard
            label="Total Registrations"
            value={stats.totalRegistrations}
            hint="Confirmed attendees across all your events"
            tone="warning"
            icon={<Users className="h-5 w-5" aria-hidden="true" />}
          />
        </Link>
      </div>

      {/* Upcoming & Past Events */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <EventSummaryList
          title="Upcoming Events"
          events={upcomingEvents}
          emptyTitle="No upcoming events"
          emptyDescription="Create an event draft and configure tickets to get started."
        />
        <EventSummaryList
          title="Past Events"
          events={pastEvents}
          emptyTitle="No past events"
          emptyDescription="Completed events will appear here after their end date."
        />
      </div>

      {/* Recent Registrations */}
      <section className="mt-6 rounded-lg border border-border bg-surface p-5 shadow-card">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-card-title text-text">Recent Registrations</h2>
          <span className="text-caption text-text-muted">
            Latest {recentRegistrations.length} entries
          </span>
        </div>

        {recentRegistrations.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" aria-hidden="true" />}
            title="No registrations yet"
            description="Once attendees register on your published event pages, the 10 most recent entries appear here."
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto rounded-md border border-border md:block">
              <table className="min-w-full divide-y divide-border text-body">
                <thead className="bg-surface-hover">
                  <tr className="text-left text-caption font-semibold uppercase tracking-wider text-text-muted">
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Participant</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Ticket</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentRegistrations.map((reg) => (
                    <tr
                      key={reg.id}
                      onClick={() =>
                        reg.eventId &&
                        navigate(`/events/${reg.eventId}/manage?tab=participants`)
                      }
                      className={
                        reg.eventId
                          ? 'cursor-pointer transition-colors hover:bg-surface-hover'
                          : 'transition-colors'
                      }
                    >
                      <td className="px-4 py-3 font-mono text-caption font-medium text-primary">
                        {reg.registrationId}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-text">{reg.name}</p>
                        <p className="text-caption text-text-muted">
                          {reg.email}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-text">{reg.eventName}</td>
                      <td className="px-4 py-3 text-text-muted">
                        {reg.ticketCategoryName}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            reg.status === 'confirmed' ? 'success' : 'danger'
                          }
                        >
                          {reg.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-caption text-text-muted">
                        {formatEventDate(reg.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked cards */}
            <div className="space-y-3 md:hidden">
              {recentRegistrations.map((reg) => (
                <div
                  key={reg.id}
                  onClick={() =>
                    reg.eventId &&
                    navigate(`/events/${reg.eventId}/manage?tab=participants`)
                  }
                  className="cursor-pointer rounded-md border border-border bg-surface-hover/50 p-3.5 text-body transition-colors hover:border-primary/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-text">{reg.name}</span>
                    <Badge
                      variant={
                        reg.status === 'confirmed' ? 'success' : 'danger'
                      }
                    >
                      {reg.status}
                    </Badge>
                  </div>
                  <p className="text-caption text-text-muted">{reg.email}</p>
                  <p className="mt-1.5 text-caption text-text">
                    {reg.eventName} &middot; {reg.ticketCategoryName}
                  </p>
                  <p className="mt-1 font-mono text-caption text-primary">
                    {reg.registrationId}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
