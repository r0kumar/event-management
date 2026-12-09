import assert from 'node:assert/strict';
import mongoose from 'mongoose';

// Set NODE_ENV=test before importing app/env so rate limiter allows 50 parallel requests
process.env.NODE_ENV = 'test';

const { env } = await import('../src/config/env.js');
const { connectDB } = await import('../src/config/db.js');
const { default: app } = await import('../src/app.js');
const { Event } = await import('../src/models/Event.js');
const { Organization } = await import('../src/models/Organization.js');
const { Registration } = await import('../src/models/Registration.js');

function extractCookie(res) {
  const setCookie = res.headers.get('set-cookie') || '';
  const match = setCookie.match(/token=([^;]+)/);
  assert.ok(match, 'Expected auth token cookie');
  return `token=${match[1]}`;
}

/**
 * Concurrency test: fires 50 parallel registrations at a 10-seat event and
 * verifies atomic reservation guarantees exactly 10 succeed with 0 oversell,
 * plus compensating release on duplicate-email E11000 failure.
 */
async function run() {
  if (!env.mongodbUri || !env.jwtSecret) {
    console.error(
      'Missing MONGODB_URI or JWT_SECRET in server/.env. Configure server/.env first.'
    );
    process.exit(1);
  }

  await connectDB();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const stamp = Date.now();
  let orgId = null;
  let eventId = null;

  try {
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}/api`;

    // 1. Register test organization
    const regOrgRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Seat Test Org',
        email: `seat-org-${stamp}@example.com`,
        password: 'Password123!',
      }),
    });
    assert.equal(regOrgRes.status, 201);
    const cookie = extractCookie(regOrgRes);
    orgId = (await regOrgRes.json()).organization.id;

    // 2. Create draft event
    const eventStart = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const eventEnd = new Date(eventStart.getTime() + 4 * 60 * 60 * 1000);
    const createRes = await fetch(`${baseUrl}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        name: `Concurrency Summit ${stamp}`,
        category: 'Conference',
        startAt: eventStart.toISOString(),
        endAt: eventEnd.toISOString(),
        mode: 'offline',
        venue: { name: 'Auditorium 1' },
      }),
    });
    assert.equal(createRes.status, 201);
    eventId = (await createRes.json()).event._id;

    // 3. Configure 10 seats across 1 active ticket category
    const regStart = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const regEnd = eventStart.toISOString();
    const ticketsRes = await fetch(`${baseUrl}/events/${eventId}/tickets`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        registrationStart: regStart,
        registrationEnd: regEnd,
        maxRegistrations: 10,
        categories: [
          { name: 'General Pass', quantity: 10, isActive: true },
        ],
      }),
    });
    assert.equal(ticketsRes.status, 200);
    const ticketCategoryId = (await ticketsRes.json()).event
      .ticketCategories[0]._id;

    // 4. Publish event
    const pubRes = await fetch(`${baseUrl}/events/${eventId}/publish`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    assert.equal(pubRes.status, 200);
    const slug = (await pubRes.json()).event.slug;

    // 5. Fire 50 parallel registrations at the 10-seat event
    const totalAttempts = 50;
    const requests = Array.from({ length: totalAttempts }, (_, idx) =>
      fetch(`${baseUrl}/public/events/${slug}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketCategoryId,
          website: '',
          answers: {
            name: `Attendee ${idx}`,
            email: `attendee-${idx}-${stamp}@example.com`,
            phone: '+919876543210',
          },
        }),
      }).then(async (res) => ({
        status: res.status,
        body: await res.json().catch(() => ({})),
      }))
    );

    const results = await Promise.all(requests);
    const succeeded = results.filter((r) => r.status === 201).length;
    const conflict = results.filter((r) => r.status === 409).length;
    const other = totalAttempts - succeeded - conflict;

    console.log('Parallel Seat Test Results (50 requests -> 10 seats):');
    console.log(`  Succeeded (201): ${succeeded}`);
    console.log(`  Sold out  (409): ${conflict}`);
    console.log(`  Other statuses:  ${other}`);

    assert.equal(succeeded, 10, `Expected exactly 10 successes, got ${succeeded}`);
    assert.equal(conflict, 40, `Expected 40 sold-out 409s, got ${conflict}`);
    assert.equal(other, 0, `Unexpected statuses count: ${other}`);

    // 6. Verify DB counters & Registration documents match exactly 10
    const finalEvent = await Event.findById(eventId);
    const dbRegCount = await Registration.countDocuments({ eventId });
    assert.equal(finalEvent.totalRemaining, 0, 'totalRemaining must be 0');
    assert.equal(
      finalEvent.ticketCategories[0].remaining,
      0,
      'Category remaining must be 0'
    );
    assert.equal(dbRegCount, 10, 'DB must contain exactly 10 registrations');

    // 7. Verify duplicate-email compensating rollback: add 1 seat, submit duplicate email -> 409 and seat stays 1
    await fetch(`${baseUrl}/events/${eventId}/tickets`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        registrationStart: regStart,
        registrationEnd: regEnd,
        maxRegistrations: 11,
        categories: [
          {
            _id: ticketCategoryId,
            name: 'General Pass',
            quantity: 11,
            isActive: true,
          },
        ],
      }),
    });

    const firstWinnerEmail = results.find((r) => r.status === 201)
      ? `attendee-${results.findIndex((r) => r.status === 201)}-${stamp}@example.com`
      : '';
    const dupRes = await fetch(`${baseUrl}/public/events/${slug}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticketCategoryId,
        website: '',
        answers: {
          name: 'Duplicate User',
          email: firstWinnerEmail,
          phone: '',
        },
      }),
    });
    assert.equal(dupRes.status, 409, 'Duplicate email must return 409');
    const afterDupEvent = await Event.findById(eventId);
    assert.equal(
      afterDupEvent.totalRemaining,
      1,
      'Compensating rollback must preserve remaining seat after duplicate-email failure'
    );

    console.log('ALL CONCURRENCY & SEAT ROLLBACK CHECKS PASSED');
  } finally {
    if (eventId) {
      await Registration.deleteMany({ eventId }).catch(() => {});
      await Event.deleteOne({ _id: eventId }).catch(() => {});
    }
    if (orgId) {
      await Organization.deleteOne({ _id: orgId }).catch(() => {});
    }
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('SEAT TEST FAILED:', err);
  process.exit(1);
});
