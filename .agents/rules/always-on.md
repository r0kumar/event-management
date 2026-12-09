# Non-Negotiable Engineering Rules

These rules apply across every phase of this project. Do not violate or weaken any of them.

1. **Ownership & Resource Isolation**
   - Every `/api/events/:eventId/**` route must use `requireAuth` + `loadOwnedEvent`.
   - `loadOwnedEvent` must validate `ObjectId`, query `{ _id, organizationId: req.user.id, deletedAt: null }`, and return `404` when not found (never `403`, to avoid leaking existence across tenants).
   - Never accept `organizationId`, `status`, `slug`, or seat counters (`totalRemaining`, `remaining`) from request bodies; strip or reject them via validation.

2. **Atomic Seat Reservation**
   - Seats are reserved **only** in `server/src/services/registrationService.js` using **one** atomic `findOneAndUpdate`.
   - Filter: `_id`, `status: 'published'`, `deletedAt: null`, `registrationsClosed: false`, `takenDownByAdmin: { $ne: true }`, `registrationStart <= now <= registrationEnd`, `totalRemaining > 0`, and `ticketCategories: { $elemMatch: { _id: ticketCategoryId, isActive: true, remaining: { $gt: 0 } } }`.
   - Update: `$inc` `totalRemaining` by `-1` and `ticketCategories.$.remaining` by `-1`.
   - If `Registration.create` fails (including duplicate email `E11000`), immediately release the seat with a compensating `$inc` (`+1` on `totalRemaining` and `ticketCategories.$.remaining`).
   - Comment every step clearly so the concurrency guarantee is easy to explain.

3. **Server-Side Dynamic Form Validation**
   - On registration, build the Zod schema on the server strictly from the **stored** `event.formFields` (never from the client request).
   - Enforce `required` (reject `""` and `[]`), `email` format, `phone` format (7–15 digits with optional leading `+`), `number`, `date`, max lengths, `select`/`radio` value in `options`, `checkbox` values all in `options`, and reject unknown keys.

4. **Security & Uploads**
   - `bcryptjs` with cost factor `10`.
   - JWT (`7d`) stored in an `httpOnly`, `SameSite` cookie (`Secure` in production; `SameSite=None; Secure` when configured for cross-site production).
   - Generic `"Invalid credentials"` error on login failure; reject inactive organizations (`isActive: false`); never return `passwordHash`.
   - Rate-limit login, register, and public registration endpoints.
   - Apply `helmet`, `express-mongo-sanitize`, request body size limits, and CORS allow-list from environment variables.
   - Validate every route input with Zod.
   - Sanitize rich text with `sanitize-html`.
   - Validate colors against `/^#[0-9a-f]{6}$/i`, fonts against a strict allow-list of 6 fonts, and URLs to `http://` or `https://` only.
   - Uploads: max 2MB, `jpeg`/`png`/`webp` only, random filenames (`nanoid` / `crypto`).
   - Public endpoints must never leak participant PII.
   - Never commit secrets to git; maintain `.env.example` files.

5. **UX & Responsiveness**
   - Responsive layouts verified at `375px`, `768px`, and `1280px`.
   - Loading, empty, and error states on every view.
   - Both client-side and server-side validation with clear, user-friendly error messages.

6. **Code Structure & Error Contract**
   - Keep controllers thin; all business logic lives in `server/src/services/`.
   - Consistent error JSON response shape: `{ message, errors? }`.
   - Keep code simple, readable, and well-commented.
