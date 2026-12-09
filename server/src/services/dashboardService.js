import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';

/**
 * Build organization-scoped dashboard metrics, upcoming/past events,
 * and recent registrations.
 */
export async function getOrganizationDashboard(organizationId) {
  const now = new Date();
  const nonDeletedEventIds = await Event.find({
    organizationId,
    deletedAt: null,
  }).distinct('_id');

  const [
    totalEvents,
    activeEvents,
    totalRegistrations,
    upcomingEvents,
    pastEvents,
    recentRegistrationDocs,
  ] = await Promise.all([
    Promise.resolve(nonDeletedEventIds.length),
    Event.countDocuments({
      organizationId,
      deletedAt: null,
      status: 'published',
      takenDownByAdmin: { $ne: true },
      endAt: { $gt: now },
    }),
    Registration.countDocuments({
      organizationId,
      eventId: { $in: nonDeletedEventIds },
      status: 'confirmed',
    }),
    Event.find({
      organizationId,
      deletedAt: null,
      status: { $ne: 'cancelled' },
      endAt: { $gte: now },
    })
      .sort({ startAt: 1 })
      .limit(5)
      .select(
        'name slug category startAt endAt mode venue status maxRegistrations totalRemaining bannerUrl'
      )
      .lean(),
    Event.find({
      organizationId,
      deletedAt: null,
      endAt: { $lt: now },
    })
      .sort({ endAt: -1 })
      .limit(5)
      .select(
        'name slug category startAt endAt mode venue status maxRegistrations totalRemaining bannerUrl'
      )
      .lean(),
    Registration.find({
      organizationId,
      eventId: { $in: nonDeletedEventIds },
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('eventId', 'name slug')
      .select(
        'registrationId name email ticketCategoryName status eventId createdAt'
      )
      .lean(),
  ]);

  const recentRegistrations = recentRegistrationDocs.map((reg) => ({
    id: reg._id.toString(),
    registrationId: reg.registrationId,
    name: reg.name,
    email: reg.email,
    ticketCategoryName: reg.ticketCategoryName,
    status: reg.status,
    eventId: reg.eventId?._id?.toString() || reg.eventId?.toString() || '',
    eventName: reg.eventId?.name || 'Deleted Event',
    createdAt: reg.createdAt,
  }));

  return {
    stats: {
      totalEvents,
      activeEvents,
      totalRegistrations,
    },
    upcomingEvents,
    pastEvents,
    recentRegistrations,
  };
}
