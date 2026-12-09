import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { Event } from '../src/models/Event.js';
import { Organization } from '../src/models/Organization.js';
import { publishEventWithSlug } from '../src/services/slugService.js';

const DEMO_ORG = {
  name: 'EventHub Demo Org',
  email: 'demo@eventhub.dev',
  phone: '+919876543210',
  description:
    'Demo organization showcasing themed event pages, ticket tiers, and dynamic registration forms.',
};

const DEMO_PASSWORD = process.env.DEMO_ORG_PASSWORD || 'DemoPass123!';
const DEMO_EVENT_NAME = 'Tech Builders Summit 2027';

/**
 * Idempotent seed script creating one demo organization and one published demo event.
 */
async function seed() {
  if (!env.mongodbUri) {
    console.error(
      'Missing MONGODB_URI in server/.env. Copy server/.env.example to server/.env and configure MONGODB_URI first.'
    );
    process.exit(1);
  }

  await connectDB();

  try {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
    let org = await Organization.findOne({ email: DEMO_ORG.email });

    if (!org) {
      org = await Organization.create({
        ...DEMO_ORG,
        passwordHash,
        role: 'org',
        isActive: true,
      });
      console.log(`Created demo organization: ${org.email}`);
    } else {
      org.passwordHash = passwordHash;
      org.isActive = true;
      await org.save();
      console.log(`Updated existing demo organization: ${org.email}`);
    }

    let demoEvent = await Event.findOne({
      organizationId: org._id,
      deletedAt: null,
      status: 'published',
    });

    if (!demoEvent) {
      const now = Date.now();
      const dayMs = 24 * 60 * 60 * 1000;
      const startAt = new Date(now + 14 * dayMs);
      const endAt = new Date(startAt.getTime() + 8 * 60 * 60 * 1000);

      demoEvent = new Event({
        organizationId: org._id,
        name: DEMO_EVENT_NAME,
        description:
          'A full-day community engineering summit covering API architecture, concurrency, and modern web tooling.',
        category: 'Conference',
        startAt,
        endAt,
        timezone: 'Asia/Kolkata',
        mode: 'offline',
        venue: {
          name: 'Indiranagar Tech Auditorium',
          address: '100 Feet Road, Indiranagar, Bengaluru, Karnataka',
          mapLink: 'https://maps.google.com/?q=Indiranagar+Bengaluru',
        },
        organizer: {
          name: org.name,
          email: org.email,
          phone: org.phone,
        },
        contact: {
          email: org.email,
          phone: org.phone,
        },
        registrationStart: new Date(now - dayMs),
        registrationEnd: new Date(startAt.getTime() - 2 * 60 * 60 * 1000),
        maxRegistrations: 100,
        totalRemaining: 100,
        ticketCategories: [
          {
            name: 'General Pass',
            description: 'Full access to all main stage sessions and networking.',
            quantity: 80,
            remaining: 80,
            isActive: true,
          },
          {
            name: 'VIP Workshop Pass',
            description: 'Includes hands-on afternoon architecture workshop.',
            quantity: 20,
            remaining: 20,
            isActive: true,
          },
        ],
        formFields: [
          {
            key: 'name',
            label: 'Full Name',
            type: 'text',
            required: true,
            placeholder: 'Enter your full name',
            options: [],
            order: 0,
            locked: true,
          },
          {
            key: 'email',
            label: 'Email Address',
            type: 'email',
            required: true,
            placeholder: 'you@example.com',
            options: [],
            order: 1,
            locked: true,
          },
          {
            key: 'phone',
            label: 'Phone Number',
            type: 'phone',
            required: false,
            placeholder: '+919876543210',
            options: [],
            order: 2,
            locked: false,
          },
          {
            key: 'organization_or_college',
            label: 'Company or College',
            type: 'text',
            required: false,
            placeholder: 'Acme Corp / IIT Delhi',
            options: [],
            order: 3,
            locked: false,
          },
          {
            key: 'tracks',
            label: 'Preferred Tracks',
            type: 'checkbox',
            required: false,
            placeholder: '',
            options: ['Backend & APIs', 'Frontend Architecture', 'AI Systems'],
            order: 4,
            locked: false,
          },
        ],
        landingPage: {
          template: 'classic',
          theme: {
            primaryColor: '#4f46e5',
            backgroundColor: '#ffffff',
            textColor: '#0f172a',
            fontFamily: 'Inter',
          },
          hero: {
            heading: DEMO_EVENT_NAME,
            subheading:
              'Build resilient full-stack applications with practical lessons from engineers.',
            highlights: [
              'Free Community Entry',
              'Live Architecture Talks',
              'Hands-on Workshops',
            ],
          },
          sections: [
            {
              type: 'about',
              title: 'About This Summit',
              enabled: true,
              order: 0,
              content: {
                html: '<p>Join builders, architects, and students for a curated day of practical engineering talks and Q&amp;A sessions.</p><ul><li>Real-world backend concurrency patterns</li><li>Modern React architecture &amp; security</li></ul>',
              },
            },
            {
              type: 'schedule',
              title: 'Schedule',
              enabled: true,
              order: 1,
              content: {
                items: [
                  {
                    time: '09:30 AM',
                    title: 'Check-in & Morning Coffee',
                    description: 'Badge pickup with your Registration ID.',
                  },
                  {
                    time: '10:30 AM',
                    title: 'Keynote: Designing Atomic Workflows',
                    description: 'Preventing race conditions in high-traffic apps.',
                  },
                ],
              },
            },
            {
              type: 'speakers',
              title: 'Featured Speakers',
              enabled: true,
              order: 2,
              content: {
                items: [
                  {
                    name: 'Ananya Sharma',
                    role: 'Principal Engineer',
                    bio: 'Focuses on distributed systems and database reliability.',
                    photoUrl: '',
                  },
                ],
              },
            },
            {
              type: 'sponsors',
              title: 'Community Partners',
              enabled: false,
              order: 3,
              content: { items: [] },
            },
            {
              type: 'venue',
              title: 'Venue & Directions',
              enabled: true,
              order: 4,
              content: {
                note: 'Doors open at 9:00 AM IST. Carry your Registration ID.',
              },
            },
            {
              type: 'faqs',
              title: 'FAQs',
              enabled: true,
              order: 5,
              content: {
                items: [
                  {
                    question: 'Is registration free?',
                    answer: 'Yes, all passes are free while seats remain.',
                  },
                ],
              },
            },
            {
              type: 'contact',
              title: 'Contact Organizers',
              enabled: true,
              order: 6,
              content: {},
            },
          ],
        },
      });

      await publishEventWithSlug(demoEvent);
      console.log(`Published demo event: /event/${demoEvent.slug}`);
    } else {
      console.log(`Existing published demo event: /event/${demoEvent.slug}`);
    }

    console.log('\nDemo Credentials:');
    console.log(`  Email:    ${DEMO_ORG.email}`);
    console.log(`  Password: ${DEMO_PASSWORD}`);
    console.log(`  Public Event Path: /event/${demoEvent.slug}`);
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch((err) => {
  console.error('SEED FAILED:', err);
  process.exit(1);
});
