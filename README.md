# EventHub — Event Management & Registration Platform

A full-stack MERN platform for organizations to create events, customize public landing pages and dynamic registration forms, manage free ticket categories with concurrency-safe capacity tracking, publish shareable event pages at `/event/:slug`, and export participant records.

---

## Overview

- **Audience:** Organizations hosting free events (conferences, workshops, meetups, hackathons) and attendees registering without payment gateways.
- **Workflow:**
  1. Organizations sign up (`/signup`) with an optional logo and sign in (`/login`).
  2. Create a draft event in a 3-step wizard (`/events/new`).
  3. Customize landing page hero, theme, and sections (`Page` tab), build a custom registration form (`Form` tab), and set ticket categories + capacity + registration window (`Tickets` tab) at `/events/:eventId/manage`.
  4. Preview drafts (`/events/:eventId/preview`), then publish to allocate an immutable `/event/:slug` URL.
  5. Collect registrations at `/event/:slug`, issue readable confirmation IDs (`/registrations/:registrationId`) with optional SMTP confirmation emails, and manage/search/export participants from the `Overview` and `Participants` tabs.

---

## Tech Stack & Rationale

### Backend (`/server`)
- **Node.js (>= 20) & Express 4 (`express@^4.21.2`, ESM):** Lightweight REST API with mature middleware compatibility (`express-mongo-sanitize`).
- **Mongoose (`mongoose@^8.9.5`) & MongoDB Atlas:**
  - **Why MongoDB?**
    1. **Embedded Landing Page & Form Documents:** Each `Event` embeds `ticketCategories[]`, `formFields[]`, and `landingPage.sections[]` (`Schema.Types.Mixed` validated per section type with Zod), so `GET /api/public/events/:slug` serves the entire page, theme, form schema, and ticket counts in a single query.
    2. **Single-Document Atomic Seat Counters:** MongoDB's atomic `Event.findOneAndUpdate` decrements both `totalRemaining` and the matched `ticketCategories.$.remaining` inside one document operation, eliminating oversell race conditions without distributed locks.
    3. **Schema-Flexible Registration Snapshots:** `Registration.answers[]` stores an array of `{ fieldKey, label, type, value }` snapshots alongside dynamic form definitions that evolve per event without SQL migrations.
- **Validation & Security:** `zod`, `bcryptjs` (cost `10`), `jsonwebtoken`, `cookie-parser`, `helmet`, `cors`, `express-rate-limit`, `express-mongo-sanitize`, `sanitize-html`.
- **Media, IDs, Email & Logging:** `multer` 2.x (memory buffer + magic-byte checks), `nanoid`, `nodemailer`, `morgan`, `dotenv`.

### Frontend (`/client`)
- **React 18 + Vite 7 + Tailwind CSS v3:** Fast SPA tooling and responsive utility styling across `375px`, `768px`, and `1280px`. *(Uses `"overrides": { "rollup": "npm:@rollup/wasm-node@^4.43.0" }` in `client/package.json` for pure-WASM bundling compatibility on Windows environments where native `.node` addons are blocked by Application Control.)*
- **Routing, Forms & Networking:** `react-router-dom`, `axios` (`withCredentials: true`), `react-hook-form`, `@hookform/resolvers`, `zod`, `react-hot-toast`, `dompurify`.

---

## Local Setup

### Prerequisites
- Node.js `>= 20.0.0`
- A MongoDB Atlas cluster connection string

### 1. Install dependencies
```powershell
npm --prefix server install
npm --prefix client install
```

### 2. Configure environment variables
Copy the example templates and fill in your MongoDB Atlas URI and JWT secret:
```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

### 3. Seed demo organization and published event (optional)
```powershell
npm --prefix server run seed
```

### 4. Start development servers
Run backend (`http://localhost:5000`) and frontend (`http://localhost:5173`) in two terminals:
```powershell
npm --prefix server run dev
npm --prefix client run dev
```

### 5. Useful verification & build commands
```powershell
# Build client bundle (outputs to client/dist)
npm --prefix client run build

# Multi-tenant isolation check (requires server/.env with MongoDB)
npm --prefix server run test:isolation

# 50-parallel-registration seat concurrency check (requires server/.env with MongoDB)
npm --prefix server run test:seats
```

---

## Environment Variables

### Server (`server/.env`)
| Variable | Default | Description |
| --- | --- | --- |
| `NODE_ENV` | `development` | Set to `production` behind HTTPS proxies (enables `trust proxy: 1` and defaults `COOKIE_SAME_SITE=none`) |
| `PORT` | `5000` | Express HTTP port |
| `MONGODB_URI` | `""` | MongoDB Atlas connection string (required in production & for DB operations) |
| `JWT_SECRET` | `""` | Secret for signing 7-day JWT cookies (required in production & for auth) |
| `JWT_EXPIRES_IN` | `7d` | JWT token lifetime |
| `CLIENT_URL` | `http://localhost:5173` | Fallback allowed origin when `CORS_ORIGINS` is unset |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated CORS origin allow-list |
| `COOKIE_SAME_SITE` | `lax` (`none` in prod) | Cookie `SameSite` policy (`lax`, `strict`, or `none`) |
| `UPLOAD_MAX_MB` | `2` | Maximum upload file size in megabytes |
| `SMTP_HOST` | `""` | Optional SMTP host for confirmation emails |
| `SMTP_PORT` | `587` | SMTP port |
| `SMTP_SECURE` | `false` | Set `true` for implicit TLS (e.g. port 465) |
| `SMTP_USER` | `""` | SMTP username |
| `SMTP_PASS` | `""` | SMTP password |
| `SMTP_FROM` | `"Event Platform <noreply@example.com>"` | Sender header on confirmation emails |
| `DEMO_ORG_PASSWORD` | `DemoPass123!` | Optional password override used by `server/scripts/seed.js` |

### Client (`client/.env`)
| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | API base URL (`/api` proxies to `localhost:5000` in Vite dev; set full `https://.../api` URL in split-origin production) |

> **Upload Storage Note:** Uploaded images (organization logos, event banners/logos, speaker photos, sponsor logos) are written to local disk under `/server/uploads`. On ephemeral free-tier hosting (such as Render or Railway free instances), `/server/uploads` is non-persistent across restarts/redeploys.

---

## Data Model (ER Diagram)

```mermaid
erDiagram
    ORGANIZATION ||--o{ EVENT : "owns"
    ORGANIZATION ||--o{ REGISTRATION : "denormalized scope"
    EVENT ||--o{ REGISTRATION : "collects"
    EVENT ||--|{ TICKET_CATEGORY : "embeds"
    EVENT ||--|{ FORM_FIELD : "embeds"
    EVENT ||--|| LANDING_PAGE : "embeds"
    REGISTRATION ||--|{ ANSWER : "embeds array"

    ORGANIZATION {
        ObjectId _id PK
        string name
        string email UK
        string phone
        string passwordHash "select false"
        string logoUrl
        string description
        string role "org | admin"
        boolean isActive
    }

    EVENT {
        ObjectId _id PK
        ObjectId organizationId FK
        string slug UK "sparse, immutable after publish"
        string name
        string category
        date startAt
        date endAt
        string timezone "Asia/Kolkata"
        string mode "online | offline"
        string status "draft | published | cancelled"
        boolean registrationsClosed
        boolean takenDownByAdmin
        date deletedAt
        date registrationStart
        date registrationEnd
        number maxRegistrations
        number totalRemaining
    }

    TICKET_CATEGORY {
        ObjectId _id PK
        string name
        string description
        number quantity
        number remaining
        boolean isActive
    }

    FORM_FIELD {
        string key
        string label
        string type "9 types"
        boolean required
        string placeholder
        string[] options
        number order
        boolean locked
    }

    LANDING_PAGE {
        string template "classic"
        object theme
        object hero
        object[] sections "about|schedule|speakers|sponsors|venue|faqs|contact"
    }

    REGISTRATION {
        ObjectId _id PK
        string registrationId UK
        ObjectId eventId FK
        ObjectId organizationId FK
        ObjectId ticketCategoryId
        string ticketCategoryName
        string name
        string email
        string phone
        string status "confirmed | cancelled"
        boolean emailSent
    }

    ANSWER {
        string fieldKey
        string label
        string type
        mixed value
    }
```

---

## API Summary

### Health & Auth
- `GET /api/health` — API uptime & MongoDB status probe.
- `POST /api/auth/register` — Multipart organization signup with optional `logo` (`authLimiter`).
- `POST /api/auth/login` — Email/password sign-in setting 7d `httpOnly` JWT cookie (`authLimiter`).
- `POST /api/auth/logout` — Clears auth cookie.
- `GET /api/auth/me` — Returns current authenticated active organization (`requireAuth`).

### Dashboard & Uploads
- `GET /api/dashboard` — Organization-scoped counts (`totalEvents`, `activeEvents`, `totalRegistrations`), up to 5 upcoming/past events, and 10 recent registrations (`requireAuth`).
- `POST /api/uploads` — Authenticated single image upload returning `{ url }` (`requireAuth`).

### Events, Builders & Management
*(All `:eventId` routes enforce `requireAuth` + `loadOwnedEvent`, returning `404` on invalid IDs, soft-deleted events, or cross-tenant access.)*
- `POST /api/events` — Create draft event (JSON or multipart with `banner` & `logo`).
- `GET /api/events` — List org events with `status`, `search`, `page`, `limit`.
- `GET /api/events/:eventId` — Fetch owned event.
- `PATCH /api/events/:eventId` — Update metadata & optional `banner`/`logo` media.
- `POST /api/events/:eventId/media` — Upload/replace/clear event `banner` and `logo`.
- `PUT /api/events/:eventId/tickets` — Configure registration window, `maxRegistrations`, and `ticketCategories[]`.
- `PUT /api/events/:eventId/form-fields` — Save up to 25 dynamic form fields across 9 types (locking `name` & `email`).
- `PUT /api/events/:eventId/landing-page` — Save `classic` theme, hero, and ordered sections with per-type Zod & HTML sanitization.
- `GET /api/events/:eventId/preview` — Owner-only sanitized event payload (works for drafts).
- `POST /api/events/:eventId/publish` — Completeness validation + immutable slug assignment on first publish.
- `POST /api/events/:eventId/unpublish` — Revert `published` event to `draft` preserving `slug`.
- `POST /api/events/:eventId/close-registrations` / `reopen-registrations` — Toggle `registrationsClosed`.
- `POST /api/events/:eventId/cancel` — Cancel event and close registrations.
- `DELETE /api/events/:eventId` — Soft delete (`deletedAt`).
- `GET /api/events/:eventId/stats` — Confirmed/remaining counts, per-category breakdown, `state`, and publish readiness.
- `GET /api/events/:eventId/participants` — Search (escaped regex), ticket/status/date filters (`to` = end of day), pagination (`limit <= 100`).
- `GET /api/events/:eventId/participants/export` — Streamed UTF-8 BOM CSV download honoring filters.
- `GET /api/events/:eventId/participants/:registrationId` — Participant detail including `answers[]`.

### Public Routes
- `GET /api/public/events/:slug` — Published/cancelled event view for active orgs (zero PII; includes `registrationState` and category `remaining`).
- `POST /api/public/events/:slug/register` — Public registration with `publicRegisterLimiter`, honeypot `"website"`, server-side dynamic Zod validation, atomic seat reservation, compensating rollback, and best-effort SMTP email.
- `GET /api/public/registrations/:registrationId` — Non-PII confirmation summary (`registrationId`, `status`, `ticketCategoryName`, `name`, event summary).

---

## Security Measures

- **Authentication & Passwords:** `bcryptjs` cost factor `10`; 7-day JWT stored in an `httpOnly`, `SameSite` cookie (`SameSite=None; Secure` + `app.set('trust proxy', 1)` in production); generic `"Invalid credentials"` error on login failures; inactive orgs rejected on login and in `requireAuth`; `passwordHash` excluded by schema (`select: false` + `toJSON` transform) and DTO serialization.
- **Tenant Isolation:** Every `/api/events/:eventId/**` route runs `requireAuth` + `loadOwnedEvent`, validating `ObjectId` and querying `{ _id, organizationId: req.user.id, deletedAt: null }`, returning `404` (never `403`). Server-managed fields (`organizationId`, `status`, `slug`, `totalRemaining`, `remaining`, `takenDownByAdmin`, `deletedAt`) are stripped by Zod.
- **Atomic Seat Reservation:** Seats are reserved exclusively in `server/src/services/registrationService.js` via one atomic `Event.findOneAndUpdate`, with compensating `$inc: +1` rollback if `Registration.create` fails (including duplicate `{ eventId, email }` `E11000`).
- **Dynamic Server Validation:** Registration answers are validated with a `.strict()` Zod schema built from the event's stored `formFields` (rejecting unknown keys, `""`, `[]`, and malformed inputs).
- **Injection, XSS & Upload Hardening:** `helmet`, `cors` allow-list from env, `100kb` JSON/urlencoded body limits, `express-mongo-sanitize` (app-level and post-multer inside `validate.js`), `express-rate-limit` on auth, uploads, and public registration, `sanitize-html` + `DOMPurify` on `about.html` (all other text rendered as plain JSX text), `#RRGGBB` color regex, 6-font allow-list, `http/https` external URL validation, 2MB JPEG/PNG/WebP magic-byte + extension checks with `nanoid` filenames, and CSV formula injection prefixing (`'` before `=`, `+`, `-`, `@`, `\t`, `\r`).

---

## Demo Credentials

Seeded via `npm --prefix server run seed` ([server/scripts/seed.js](server/scripts/seed.js)):
- **Email:** `demo@eventhub.dev`
- **Password:** `DemoPass123!`
- Creates one demo organization (`EventHub Demo Org`) and one published demo event (`Tech Builders Summit 2027`) with General & VIP ticket tiers, custom form fields, and themed landing sections.

---

## Features Completed, Skipped & Known Issues

### Features Completed
- **Phase 0:** Monorepo structure, `.gitignore`, `.agents/rules/always-on.md`, `docs/architecture.md`, `.env.example` templates, `/api/health`, Axios + Vite proxy.
- **Phase 1:** Organization model, multipart signup (optional logo), login/logout/me, shared middleware (`requireAuth`, `validate`, `asyncHandler`, `errorHandler`, `upload`, `rateLimit`), `AuthContext`, `ProtectedRoute`, UI primitives, responsive `Navbar`.
- **Phase 2:** Event & Registration models, `loadOwnedEvent`, events CRUD + banner/logo uploads, cancel & soft-delete, org dashboard API & UI, `EventsListPage`, 3-step `CreateEventPage` wizard, `server/scripts/isolation-test.js`.
- **Phase 3:** `TicketEditor`, `FormFieldEditor` (8 presets, 9 field types, live preview), `LandingPageBuilder` (theme, hero, 7 section types, `POST /api/uploads`, unsaved-changes warnings), `eventPresenter.toPublicEvent()`, owner preview endpoint.
- **Phase 4:** Shared `ClassicTemplate` + `SectionRenderer` + 7 section components, `PreviewEventPage`, `slugService` (4-char suffix, `E11000` retry, immutable after publish), `publishService`, `registrationState` (`not_started` | `open` | `ended` | `sold_out` | `closed` | `cancelled`).
- **Phase 5:** Public `/event/:slug`, dynamic `RegistrationForm`, atomic seat reservation & compensating rollback, honeypot + strict rate limit, `emailService`, `/registrations/:registrationId` confirmation page, `server/scripts/seat-test.js` (50 parallel requests).
- **Phase 6:** Event stats endpoint & `EventOverviewTab` (progress bars, guarded publish/unpublish/close/reopen/cancel/delete), `ParticipantsTab` (debounced search, ticket/status/date filters, pagination, detail drawer, streamed UTF-8 BOM formula-safe CSV export).
- **Phase 7:** Production `trust proxy` / CORS / cookie hardening, `server/scripts/seed.js`, codebase audit checklist, 3-viewport UI audit, and `README.md`.

### Features Skipped
- Admin panel (`role: 'admin'` & `takenDownByAdmin` moderation UI)
- QR tickets
- Charts
- Drag-and-drop reordering (uses accessible Up/Down controls instead)
- Extra landing page templates (only `classic` is implemented)
- File-upload registration form field
- Custom per-field validation regex rules
- Cloudinary integration (images are stored locally in `/server/uploads`)

### Known Issues
- **Ephemeral & abandoned uploads:** Local files in `/server/uploads` do not persist across ephemeral free-host restarts, and one-off images uploaded via `POST /api/uploads` that are never saved to a landing page are not garbage-collected on disk (replaced/removed saved speaker & sponsor images are cleaned up when saving the landing page).
- **In-app SPA route blocking:** Builder unsaved-changes prompts protect tab switches and browser tab close/refresh (`beforeunload`), though client-side `<Link>` clicks in the navbar do not trigger a React Router navigation blocker.
- **MongoDB required for live flows:** Running `seed.js`, `test:isolation`, `test:seats`, and authenticated dashboard/public registration flows requires configuring `server/.env` with a MongoDB Atlas URI.

---

## Assumptions
- **Default Timezone:** New events default to IST (`Asia/Kolkata`).
- **One Seat Per Registration:** Each submission reserves and decrements exactly `1` seat (`totalRemaining` and selected category `remaining`).
- **One Registration Per Email Per Event:** Enforced at the database level via unique compound index `{ eventId: 1, email: 1 }`.
- **Definition of "Active" Event:** In dashboard metrics (`GET /api/dashboard`), an event is counted as active when `status === 'published'`, `deletedAt === null`, `takenDownByAdmin !== true`, and `endAt > now`.
- **Lifecycle Actions (`unpublish` vs `close` vs `cancel` vs `delete`):**
  - `unpublish`: Reverts `status` to `'draft'`, hides `/event/:slug`, keeps the allocated `slug` immutable, and preserves existing registrations.
  - `close`: Keeps `/event/:slug` visible while setting `registrationsClosed: true` (`registrationState: 'closed'`); reversible via `reopen-registrations`.
  - `cancel`: Sets `status: 'cancelled'` and `registrationsClosed: true`; public page displays a cancelled banner and further edits/republishing/reopening are blocked.
  - `delete`: Soft-delete (`deletedAt = new Date()`); hides the event from organizer views and public lookups (`404`).
- **Locked Core Form Fields:** `name` (`text`) and `email` (`email`) are always required and locked (`locked: true`).
- **Immutable Slug:** Generated once on first publish (`<slugified-name>-<4chars>`) and never mutated afterward.
