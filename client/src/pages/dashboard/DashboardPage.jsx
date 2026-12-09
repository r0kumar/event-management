import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchDashboard } from '../../api/dashboardApi.js';
import { useAuth } from '../../hooks/useAuth.js';
import { formatEventDate, getEventStatusVariant } from '../../utils/formatDate.js';
import { StatCard } from '../../components/dashboard/StatCard.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';

function EventSummaryList({ title, events, emptyTitle, emptyDescription }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <Link
          to="/events"
          className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
        >
          View all
        </Link>
      </div>

      {events.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <ul className="divide-y divide-slate-100">
          {events.map((event) => (
            <li
              key={event._id}
              className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <Link
                  to={`/events/${event._id}/manage`}
                  className="block truncate text-sm font-semibold text-slate-900 hover:text-indigo-600"
                >
                  {event.name}
                </Link>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatEventDate(event.startAt)} &middot;{' '}
                  {event.mode === 'online'
                    ? 'Online'
                    : event.venue?.name || 'Venue TBD'}
                </p>
              </div>
              <div className="flex items-center gap-2">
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
          ))}
        </ul>
      )}
    </section>
  );
}

export function DashboardPage() {
  const { organization } = useAuth();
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
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {organization?.name} Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your events, live capacity, and incoming registrations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/events">
            <Button variant="secondary">My Events</Button>
          </Link>
          <Link to="/events/new">
            <Button>+ Create Event</Button>
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Events"
          value={stats.totalEvents}
          hint="All non-deleted drafts, published & cancelled"
        />
        <StatCard
          label="Active Events"
          value={stats.activeEvents}
          hint="Published events with end date in the future"
        />
        <StatCard
          label="Total Registrations"
          value={stats.totalRegistrations}
          hint="Confirmed attendees across all your events"
        />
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
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-slate-900">
          Recent Registrations
        </h2>

        {recentRegistrations.length === 0 ? (
          <EmptyState
            title="No registrations yet"
            description="Once attendees register on your published event pages, the 10 most recent entries appear here."
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-4">ID</th>
                    <th className="pb-3 pr-4">Participant</th>
                    <th className="pb-3 pr-4">Event</th>
                    <th className="pb-3 pr-4">Ticket</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentRegistrations.map((reg) => (
                    <tr key={reg.id}>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-700">
                        {reg.registrationId}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-900">{reg.name}</p>
                        <p className="text-xs text-slate-500">{reg.email}</p>
                      </td>
                      <td className="py-3 pr-4 text-slate-700">
                        {reg.eventName}
                      </td>
                      <td className="py-3 pr-4 text-slate-700">
                        {reg.ticketCategoryName}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge
                          variant={
                            reg.status === 'confirmed' ? 'success' : 'danger'
                          }
                        >
                          {reg.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-xs text-slate-500">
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
                  className="rounded-lg border border-slate-200 p-3 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">
                      {reg.name}
                    </span>
                    <Badge
                      variant={
                        reg.status === 'confirmed' ? 'success' : 'danger'
                      }
                    >
                      {reg.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">{reg.email}</p>
                  <p className="mt-1 text-xs text-slate-700">
                    {reg.eventName} &middot; {reg.ticketCategoryName}
                  </p>
                  <p className="mt-1 font-mono text-xs text-slate-500">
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
