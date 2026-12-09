# Architecture & Technical Specification

## 1. Product Overview
An **Event Management & Registration Platform** for free events (no payment processing).
Organizations sign up, create events, customize a public landing page and dynamic registration form, configure ticket categories with seat capacities, publish events at `/event/:slug`, collect registrations with atomic seat guarantees, and manage participants from a dashboard.

---

## 2. Stack
- **Monorepo Layout:** `/server` (REST API) and `/client` (SPA).
- **Backend (`/server`):** Node.js (20+), Express (ESM), Mongoose (MongoDB Atlas), Zod, bcryptjs, jsonwebtoken, cookie-parser, multer, helmet, cors, express-rate-limit, express-mongo-sanitize, sanitize-html, nanoid, nodemailer, morgan.
- **Frontend (`/client`):** React + Vite, Tailwind CSS, React Router, Axios, react-hook-form, Zod, react-hot-toast, DOMPurify.
- **Media Storage:** Local disk in `/server/uploads` served statically. *(Note: On ephemeral free-tier hosting such as Render/Railway free instances, local uploads are non-persistent across restarts/redeploys; a production upgrade would move storage to S3/R2/Cloudinary.)*

---

## 3. Frozen Data Model (Mongoose)

### `Organization`
- `name`, `email` (unique, lowercase), `phone`, `passwordHash` (`select: false`), `logoUrl`, `description`, `role` (`'org' | 'admin'`), `isActive`.

### `Event`
- `organizationId` (ObjectId ref `Organization`, indexed)
- `slug` (unique sparse; `undefined` while draft; immutable after first publish)
- `name`, `description`, `category`, `startAt`, `endAt`, `timezone` (default `'Asia/Kolkata'`), `mode` (`'online' | 'offline'`)
- `venue`: `{ name, address, mapLink }`, `onlineLink`
- `organizer`: `{ name, email, phone }`, `contact`: `{ email, phone }`
- `bannerUrl`, `logoUrl`
- `status`: `'draft' | 'published' | 'cancelled'`
- `registrationsClosed`, `takenDownByAdmin`, `deletedAt` (soft delete)
- `registrationStart`, `registrationEnd`, `maxRegistrations`, `totalRemaining` (atomic counter)
- `timestamps` (`createdAt`, `updatedAt`)
- **Embedded `ticketCategories[]`:** `name`, `description`, `quantity`, `remaining` (atomic counter), `isActive`
- **Embedded `formFields[]`:** `key` (stable `/^[a-z0-9_]+$/`), `label`, `type` (`text | textarea | email | phone | number | select | radio | checkbox | date`), `required`, `placeholder`, `options[]`, `order`, `locked`
  - *Defaults on new event:* locked `name` (`text`, required) and `email` (`email`, required), plus optional `phone`.
- **Embedded `landingPage`:**
  - `template`: `'classic'`
  - `theme`: `{ primaryColor, backgroundColor, textColor, fontFamily }`
  - `hero`: `{ heading, subheading, highlights[] }`
  - `sections[]`: `{ type ('about' | 'schedule' | 'speakers' | 'sponsors' | 'venue' | 'faqs' | 'contact'), title, enabled, order, content: Mixed }`
  - *Section `content` validated per type with Zod:* `about { html }`, `schedule { items[{ time, title, description }] }`, `speakers { items[{ name, role, bio, photoUrl }] }`, `sponsors { items[{ name, logoUrl, link }] }`, `faqs { items[{ question, answer }] }`, and optional overrides for `venue`/`contact`.
  - *Defaults on new event:* `about`, `venue`, `contact` enabled; `schedule`, `speakers`, `sponsors`, `faqs` disabled.
- **Indexes:** `{ organizationId: 1, createdAt: -1 }`, `{ organizationId: 1, status: 1, startAt: 1 }`.

### `Registration`
- `registrationId` (unique readable code, e.g., 3-letter prefix + `nanoid(8)` uppercase)
- `eventId`, `organizationId` (denormalized), `ticketCategoryId`, `ticketCategoryName` (snapshot)
- `name`, `email` (lowercase), `phone`
- `answers[]`: `{ fieldKey, label, type, value }` *(stored as an array, not a Map)*
- `status`: `'confirmed' | 'cancelled'`, `emailSent`, `timestamps`
- **Indexes:** `{ eventId: 1, createdAt: -1 }`, unique `{ eventId: 1, email: 1 }`, `{ organizationId: 1, createdAt: -1 }`.

---

## 4. Key Architectural Invariants
- **Tenant Isolation:** All `/api/events/:eventId/**` endpoints enforce `requireAuth` + `loadOwnedEvent`, returning `404` for missing or non-owned events. Server-controlled fields (`organizationId`, `status`, `slug`, counters) are never taken from client input.
- **Concurrency-Safe Seats:** Seat decrements happen exclusively in `services/registrationService.js` via one atomic `findOneAndUpdate` against `Event` with compensating `$inc` rollback if `Registration.create` fails.
- **Dynamic Server Validation:** Registration answers are validated on the server using a Zod schema generated dynamically from the event's persisted `formFields`.
- **Thin Controllers:** Route handlers parse/validate input and delegate business logic to `services/`, returning consistent `{ message, errors? }` error payloads.
- **Security Posture:** Cost-10 bcrypt, 7d httpOnly cookies, rate limiting, helmet, mongo-sanitize, strict CORS allow-list, HTML sanitization (`sanitize-html` on server, `DOMPurify` on client), strict hex colors/font allow-list/http(s) URLs, and 2MB jpeg/png/webp upload checks.

---

## 5. Phased Roadmap
- **Phase 0:** Monorepo setup, documentation, rules, `.gitignore`, `.env.example`, runnable server + client scaffolds, `GET /api/health`.
- **Phase 1:** Auth (`Organization`, register/login/logout/me, middleware, client AuthContext + UI primitives + navbar).
- **Phase 2:** Events CRUD, `loadOwnedEvent`, media uploads, org dashboard, 3-step create wizard, tenant isolation verification script.
- **Phase 3:** Builders (`tickets`, `form-fields`, `landing-page`, `/api/uploads`, `eventPresenter`, owner preview, Manage page tabs).
- **Phase 4:** Shared landing page renderer (`ClassicTemplate` + 7 sections), preview page, `slugService`, publish/unpublish/close/reopen, `registrationState`.
- **Phase 5:** Public event page, atomic registration service, dynamic validation, confirmation email (`nodemailer`), confirmation + 404 pages, parallel 50-request seat concurrency test.
- **Phase 6:** Participant stats, filtered/paginated participant table & drawer, streamed formula-safe CSV export, full dashboard & overview metrics.
- **Phase 7:** Full security/rules audit, 3-viewport browser UI audit, seed script, production cookie/CORS hardening, final `README.md`.

---

## 6. Features Intentionally Skipped
Admin panel, QR tickets, charts, drag-and-drop, extra landing templates, file-upload form field, custom field regex validation rules, and Cloudinary integration.
