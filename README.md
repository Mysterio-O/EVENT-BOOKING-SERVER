# EventHive — Event Ticket Booking Platform (Backend API)

> **One-line summary:** Event Ticket Booking Platform with Stripe Sandbox checkout, atomic seat inventory management, and role-based access control (**Roles:** `ATTENDEE`, `ORGANIZER`, `ADMIN`).

---

## Live Links & Repositories

- **Server Repository:** https://github.com/Mysterio-O/EVENT-BOOKING-SERVER
- **Live Server API:** `https://<your-deployed-server-url>/api/v1/health` *(update after deploying)*
- **Client Repository:** `https://github.com/<your-username>/<client-repo>` *(update after frontend repo creation)*
- **Live Client App:** `https://<your-client>.vercel.app` *(update after deploying)*

---

## Problem Statement

Event organizers often struggle with manual ticket tracking, seat overselling during concurrent checkouts, and unverified payment confirmations, while attendees lack a single place to discover events, pay securely online, and track ticket approval status. **EventHive** solves this with a relational PostgreSQL + Prisma backend that enforces strict role permissions, verifies every Stripe Sandbox payment server-side, and guarantees atomic seat inventory updates.

---

## Roles & Permissions

| Role | Key Capabilities |
| :--- | :--- |
| **`ATTENDEE`** | Browse/search/filter events, book tickets & pay via Stripe Checkout Sandbox, edit own pending booking details/quantity, cancel eligible bookings, delete pending/cancelled bookings, view personal booking/payment history & dashboard stats. |
| **`ORGANIZER`** | Create, edit, and delete **only their own** events, view bookings for their own events, approve paid tickets (`PAID → APPROVED`), mark attendance complete (`APPROVED → COMPLETED`), cancel/refund bookings (restoring seats), and view real-time revenue stats & event chart data. |
| **`ADMIN`** | View all platform users (search/filter/pagination), change user roles, block/unblock users (with self-lockout protection & instant JWT invalidation), manage all events, view the global bookings & payments ledger, and monitor platform-wide KPIs. |

---

## Test Login Credentials (Seeded in Neon DB)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@eventhive.dev` | `Admin@123` |
| **Organizer** | `organizer@eventhive.dev` | `Organizer@123` |
| **Attendee** | `attendee@eventhive.dev` | `Attendee@123` |

*(Additional seeded accounts: `studio@eventhive.dev` / `Organizer@123`, `rafi@eventhive.dev` / `Attendee@123`.)*

---

## Tech Stack

- **Runtime & Framework:** Node.js, Express.js (v4), TypeScript
- **Database & ORM:** PostgreSQL on **Neon DB** (`DATABASE_URL` pooled + `DIRECT_URL` direct) + **Prisma ORM v6**
- **Authentication:** Unified Express JWT (`jsonwebtoken`), `bcryptjs`, Google OAuth ID-Token verification (`google-auth-library`)
- **Validation:** Zod (`validateRequest` middleware + fail-fast `env.ts`)
- **Payments:** Stripe Checkout Sandbox (`stripe`) with server-side `sessions.retrieve` verification

---

## Modular Architecture

Feature modules under `src/modules/<module>/` strictly separate concerns into four files:
- `<module>.route.ts` — Route definitions & middleware wiring (`verifyJWT`, `verifyRole`, `validateRequest`)
- `<module>.validation.ts` — Zod request schemas (`body`, `query`, `params`)
- `<module>.controller.ts` — HTTP request/response translation via `catchAsync` & `sendResponse` (zero business logic or Prisma calls)
- `<module>.service.ts` — Business rules, ownership guards, Stripe integration, and Prisma queries/transactions

---

## Core API Endpoints (`/api/v1`)

| Module | Method & Route | Access | Purpose |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/google` | Public | Email/password & Google OAuth issuing unified Express JWT |
| **Auth** | `GET /auth/me` | `verifyJWT` | Fresh DB profile + active/not-blocked verification |
| **Users** | `PATCH /users/me` | `verifyJWT` | Update own `name` / `avatarUrl` |
| **Users** | `GET /users`, `PATCH /users/:id/role`, `PATCH /users/:id/block` | `ADMIN` | Paginated user management, role change, block/unblock |
| **Events** | `GET /events`, `GET /events/:id` | Public | Server-side search, category/city/price filter, sort & pagination |
| **Events** | `GET /events/my-events`, `GET /events/admin/all` | `ORGANIZER` / `ADMIN` | Role-scoped event management listings |
| **Events** | `POST /events`, `PATCH /events/:id`, `DELETE /events/:id` | `ORGANIZER` (own) / `ADMIN` | Full Event CRUD with ownership, seat-delta, and active-booking guards |
| **Bookings** | `POST /bookings`, `POST /bookings/:id/checkout` | `ATTENDEE` | Create `PENDING` booking & Stripe Checkout URL / resume payment |
| **Bookings** | `POST /bookings/verify-payment` | `ATTENDEE` | Server-side Stripe verification + atomic seat decrement (`PENDING → PAID`) |
| **Bookings** | `GET /bookings/my-bookings`, `/organizer-bookings`, `/` | `ATTENDEE` / `ORGANIZER` / `ADMIN` | Role-scoped booking & payment history |
| **Bookings** | `PATCH /bookings/:id`, `PATCH /bookings/:id/status`, `DELETE /bookings/:id` | Role & Owner Checked | Full Booking CRUD + `PAID → APPROVED → COMPLETED / CANCELLED` with seat restoration |
| **Stats** | `GET /stats/attendee`, `/stats/organizer`, `/stats/admin` | Matching Role | Real PostgreSQL KPIs and chart breakdowns |

---

## Where We Store the JWT & Why

- **Backend:** Express issues a signed JWT (`{ userId, email, role }`, 7-day expiry) and authenticates private API calls via the `Authorization: Bearer <token>` header in `src/middlewares/verifyJWT.ts`. On every protected request, `verifyJWT` also performs a lightweight PostgreSQL check (`id`, `role`, `isBlocked`) so blocked users or demoted roles lose access immediately rather than waiting for token expiration.
- **Frontend (Cross-Domain Trade-Off):** Because the Next.js client (Vercel) and Express API (Render/Vercel) are deployed on **separate domains**, backend-set cross-site `SameSite=None; Secure` cookies are frequently blocked by Safari ITP and Brave, breaking hard page reloads on private routes. Pure `localStorage` is unreadable in Next.js server/middleware routing, causing protected-route redirect flashes. Therefore, the Next.js client stores the JWT in a **first-party cookie (`SameSite=Lax; Secure`)** scoped to the client domain (so Next.js Middleware protects `/dashboard/*` cleanly on F5 reloads with `?redirect=` preservation) and sends it as `Authorization: Bearer <token>` to Express. XSS exposure is mitigated via React's automatic output escaping, strict Zod validation, and zero `dangerouslySetInnerHTML`.

---

## Key Design Decision & Why

### Server-Side Idempotent Stripe Verification + Atomic PostgreSQL Seat Decrement
Never trusting client-side redirect flags (`/checkout/success?session_id=...`), `POST /api/v1/bookings/verify-payment` calls `stripe.checkout.sessions.retrieve(sessionId)` directly from the server, verifies `session.payment_status === 'paid'` and `booking.userId === req.user.userId`, and runs a `prisma.$transaction`:
1. **Idempotency:** If `booking.paymentStatus === 'PAID'` (e.g., user refreshes the success page), it returns the confirmed booking immediately without deducting seats again.
2. **Atomic Anti-Overbooking:** Executes a conditional `updateMany` (`WHERE id = eventId AND availableSeats >= quantity`), leveraging PostgreSQL row-level locking so concurrent checkouts can never push `availableSeats` below zero. If seats sell out mid-checkout, the server automatically refunds the Stripe PaymentIntent and marks the booking `CANCELLED` / `REFUNDED`.
3. **Seat Restoration Invariant:** Cancelling a `PAID` or `APPROVED` booking atomically increments `availableSeats += quantity` and marks `paymentStatus = REFUNDED`, while `COMPLETED` and `CANCELLED` are terminal states preventing double restoration.

---

## Local Setup & Deployment

```bash
# 1. Install dependencies (automatically runs prisma generate via postinstall)
npm install

# 2. Configure environment variables
cp .env.example .env
# Fill DATABASE_URL, DIRECT_URL, JWT_SECRET, GOOGLE_CLIENT_ID, STRIPE_SECRET_KEY, CLIENT_URL

# 3. Apply Neon PostgreSQL migrations & seed demo data
npx prisma migrate dev
npm run prisma:seed

# 4. Run development server
npm run dev
```

### Deploying to Render / Railway or Vercel
- **Render / Railway:** Build Command: `npm install && npm run build` | Start Command: `npm start`
- **Vercel Serverless:** Ready out of the box via `vercel.json` + `api/index.ts`. Add all `.env` keys in Project Settings → Environment Variables and set `CLIENT_URL` to your deployed frontend domain.
