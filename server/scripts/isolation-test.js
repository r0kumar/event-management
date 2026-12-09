import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { Event } from '../src/models/Event.js';
import { Organization } from '../src/models/Organization.js';

/**
 * Multi-tenant isolation verification script.
 * Registers Org A and Org B, creates an event owned by Org A, and proves
 * Org B receives 404 (never 200 or 403) on every Org A /api/events/:eventId/** route.
 */
function extractAuthCookie(res) {
  const setCookie = res.headers.get('set-cookie') || '';
  const match = setCookie.match(/token=([^;]+)/);
  assert.ok(match, 'Expected auth token cookie in response');
  return `token=${match[1]}`;
}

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
  const orgAEmail = `isolation-a-${stamp}@example.com`;
  const orgBEmail = `isolation-b-${stamp}@example.com`;
  let orgAId = null;
  let orgBId = null;
  let eventAId = null;

  try {
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}/api`;

    // 1. Register Org A
    const regARes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Isolation Org A',
        email: orgAEmail,
        password: 'Password123!',
      }),
    });
    assert.equal(regARes.status, 201, 'Org A register should return 201');
    const cookieA = extractAuthCookie(regARes);
    const bodyA = await regARes.json();
    orgAId = bodyA.organization.id;

    // 2. Register Org B
    const regBRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Isolation Org B',
        email: orgBEmail,
        password: 'Password123!',
      }),
    });
    assert.equal(regBRes.status, 201, 'Org B register should return 201');
    const cookieB = extractAuthCookie(regBRes);
    const bodyB = await regBRes.json();
    orgBId = bodyB.organization.id;

    // 3. Org A creates a draft event
    const startAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const endAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    const createRes = await fetch(`${baseUrl}/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieA,
      },
      body: JSON.stringify({
        name: 'Org A Private Draft Event',
        category: 'Conference',
        startAt,
        endAt,
        mode: 'offline',
        venue: { name: 'Hall A' },
      }),
    });
    assert.equal(createRes.status, 201, 'Org A create event should return 201');
    const createdBody = await createRes.json();
    eventAId = createdBody.event._id;

    // 4. Prove Org B gets 404 (never 403 or 200) on EVERY Org A event route
    const routesToProbe = [
      { method: 'GET', path: `/events/${eventAId}` },
      {
        method: 'PATCH',
        path: `/events/${eventAId}`,
        body: JSON.stringify({ name: 'Hijacked Name' }),
      },
      {
        method: 'POST',
        path: `/events/${eventAId}/media`,
        body: JSON.stringify({ removeBanner: true }),
      },
      { method: 'POST', path: `/events/${eventAId}/cancel` },
      { method: 'DELETE', path: `/events/${eventAId}` },
      { method: 'GET', path: '/events/not-a-valid-objectid' },
    ];

    for (const probe of routesToProbe) {
      const res = await fetch(`${baseUrl}${probe.path}`, {
        method: probe.method,
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieB,
        },
        body: probe.body,
      });
      assert.equal(
        res.status,
        404,
        `Expected 404 for Org B on ${probe.method} ${probe.path}, got ${res.status}`
      );
      console.log(`PASS: Org B ${probe.method} ${probe.path} -> 404`);
    }

    // 5. Verify Org B list & dashboard do not expose Org A's event
    const listBRes = await fetch(`${baseUrl}/events`, {
      headers: { Cookie: cookieB },
    });
    assert.equal(listBRes.status, 200);
    const listB = await listBRes.json();
    assert.equal(listB.events.length, 0, 'Org B list should have 0 events');

    const dashBRes = await fetch(`${baseUrl}/dashboard`, {
      headers: { Cookie: cookieB },
    });
    assert.equal(dashBRes.status, 200);
    const dashB = await dashBRes.json();
    assert.equal(dashB.stats.totalEvents, 0);

    // 6. Verify Org A still accesses its own event, and soft-delete hides it with 404
    const getARes = await fetch(`${baseUrl}/events/${eventAId}`, {
      headers: { Cookie: cookieA },
    });
    assert.equal(getARes.status, 200);

    const delARes = await fetch(`${baseUrl}/events/${eventAId}`, {
      method: 'DELETE',
      headers: { Cookie: cookieA },
    });
    assert.equal(delARes.status, 200);

    const afterDeleteRes = await fetch(`${baseUrl}/events/${eventAId}`, {
      headers: { Cookie: cookieA },
    });
    assert.equal(
      afterDeleteRes.status,
      404,
      'Soft-deleted event must return 404 even to owner'
    );

    console.log('ALL TENANT ISOLATION CHECKS PASSED');
  } finally {
    if (eventAId) {
      await Event.deleteOne({ _id: eventAId }).catch(() => {});
    }
    const orgIds = [orgAId, orgBId].filter(Boolean);
    if (orgIds.length > 0) {
      await Organization.deleteMany({ _id: { $in: orgIds } }).catch(() => {});
    }
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('ISOLATION TEST FAILED:', err);
  process.exit(1);
});
