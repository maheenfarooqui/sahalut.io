# Sahulat Platform — Backend (FemHack 2026 · MWAD-F)

Customers book home and health services, providers manage jobs in real time, and admins run the marketplace.
Every sensitive action is checked **on the server** by role and ownership.

**Stack:** Node.js 20+ · Express 5 · MongoDB Atlas + Mongoose · JWT + bcrypt · Socket.IO · Multer + ImageKit · QRCode

---

## Quick start

```bash
npm install
cp .env.example .env        # fill in MONGO_URI, JWT_SECRET, ADMIN_SIGNUP_CODE, SEED_PASSWORD, IMAGEKIT_*
npm run seed:users          # admin / provider / customer demo accounts (+ PKR 25,000 demo wallet)
npm run import:data         # Sahulat Data Pack -> MongoDB (~1 min, safe to re-run)
npm run dev                 # http://localhost:3000  (REST + Socket.IO on the same port)
npm run demo                # in a 2nd terminal: live end-to-end demo (55 checks)
```

> MongoDB **Atlas (replica set)** is required: wallet payments and refunds use multi-document transactions.
> Put a database name in `MONGO_URI` (`...mongodb.net/sahulat_db?...`), otherwise Mongo uses `test`.

### Seeded accounts (password = `SEED_PASSWORD` from `.env`)
| Role | Email | Notes |
|---|---|---|
| admin | `admin@sahulat.test` | |
| provider | `provider@sahulat.test` | "Ali Plumbing Services", verified, S003/S002, Clifton + DHA |
| customer | `customer@sahulat.test` | wallet starts at PKR 25,000 |
| imported customers | e.g. `areeba.memon1@example.pk` | 1,200 from `customers.csv`, wallet 0 |
| imported providers | `p0001@provider.sahulat.test` … `p0180@…` | 141 verified, 39 pending |

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["React + Vite client"]
    UI[Pages: booking, tracking, wallet, admin]
    SC[socket.io-client]
  end

  subgraph API["Node.js / Express API (server.js)"]
    MW["Middleware<br/>verifyToken → authorize(role) → ownership"]
    R["Routes<br/>/users /providers /bookings /payments<br/>/wallet /notifications /admin"]
    C[Controllers]
    SV["Services<br/>wallet (transactions) · rating · notification"]
    EV(("appEvents<br/>event bus"))
    EH["eventHandlers<br/>refund.listener"]
    IO["Socket.IO server<br/>JWT handshake · rooms:<br/>user:id · role:admin · booking:id"]
  end

  DB[("MongoDB Atlas<br/>users · providerprofiles · bookings<br/>payments · wallets · wallettransactions<br/>notifications · reviews · availabilities · counters")]
  ST[("ImageKit<br/>provider documents")]
  DP[/"Sahulat Data Pack<br/>(CSV/JSON)"/]

  UI -- "REST + JWT (Bearer / cookie)" --> MW --> R --> C
  C --> SV --> DB
  C -- "Multer (memory)" --> ST
  C -- emit --> EV --> EH
  EH -- "save notification" --> DB
  EH -- "live events" --> IO
  SC <-- "WebSocket (JWT in auth)" --> IO
  DP -- "npm run import:data" --> DB
```

**How a status change flows:** provider `PATCH /bookings/:id/status` → `verifyToken` (JWT + user re-loaded from DB) →
controller checks the transition table + ownership → atomic `findOneAndUpdate({status: from})` with `$push` to history →
`appEvents.emit("booking:status")` → `eventHandlers` stores a notification for the other party and emits
`booking:status` to rooms `booking:<id>`, `user:<customer>`, `user:<provider>`, `role:admin`.

### Folder layout
```
src/
  config/       env, roles (customer/provider/admin), catalog (17 services, areas, statuses)
  middlewares/  auth (verifyToken, authorize, checkOwnership), upload (Multer), rate limit, errors
  models/       user, providerProfile, booking, counter, payment, wallet, notification, review, availability
  controllers/  auth, provider, booking, payment, wallet, notification, review, availability, admin
  services/     wallet (transactions, idempotency, refunds), notification, rating, events, eventHandlers
  socket/       Socket.IO server (JWT auth, rooms) + shared io holder
scripts/        seedUsers, importDataPack, demoFlow (live demo / e2e test)
postman/        Sahulat.postman_collection.json
```

---

## Core tasks — what is implemented

### 1. Auth & RBAC (`/api/users`)
- JWT (7 days, httpOnly cookie **or** `Authorization: Bearer`), bcrypt (cost 12), rate-limited login/register.
- Roles `customer` (default) · `provider` (self sign-up) · `admin` (**only with `inviteCode` = `ADMIN_SIGNUP_CODE`**, timing-safe compare).
- `verifyToken` re-loads the user from MongoDB on every request → role changes and blocks apply immediately; blocked users' sockets are disconnected.
- `authorize(...roles)` (`adminOnly`, `providerOnly`, `customerOnly`) and ownership checks on every protected route.
- Admin: `GET /admin/all?role=&q=`, `PATCH /admin/:id/status` (block/unblock).

### 2. Provider management (`/api/providers`)
- Provider applies with documents: `POST /apply` (multipart: `businessName`, `services` e.g. `S003,S002`, `areas`, `experienceYears`, `hourlyRate`, files `cnicFront`*, `cnicBack`*, `certificate` — JPG/PNG/WEBP/PDF ≤ 5 MB) → status `pending`.
- Admin: `GET /admin/applications?status=pending`, `GET /admin/:id` (docs + history), `PATCH /admin/:id/verify`, `PATCH /admin/:id/reject` (reason required). Atomic status change; append-only `reviewHistory`.
- Public: `GET /` (verified only, `isVerified: true` = **Verified badge**; filters `service, category, area, q, sort=rate`), `GET /:id`, `GET /categories`. Documents are never public.

### 3. Booking lifecycle (`/api/bookings`)
- `POST /` (customer): verified provider + offers the service + serves the area + future slot (+ inside provider calendar if set).
- Tracking number **`SH-2026-0001`** from an atomic counter (`$inc`).
- Statuses `Requested → Accepted → On the way → In Progress → Completed`, `Cancelled`.

  | From → To | Who |
  |---|---|
  | Requested → Accepted | provider (final `quotedPrice` within service range) |
  | Accepted → On the way → In Progress → Completed | provider |
  | Requested / Accepted → Cancelled | customer, provider, admin (reason required) |
  | On the way / In Progress → Cancelled | admin only |
- **History is append-only and never editable:** no edit route, and model hooks reject `$set`/`$pull`/replace/`save()` changes to existing entries (only `$push`).
- Atomic transitions (two clicks at once → second gets 409). Slot double-booking blocked by a unique `slotKey` index.
- `GET /` role-scoped list (customer → own, provider → assigned, admin → all) with `status, category, service, area, q, from, to`; `GET /:id` (+ `allowedNext`), `GET /:id/history`, `GET /track/:trackingNumber` (public, limited info).

### 4. Real-time with Socket.IO
- Connect with `io(URL, { auth: { token } })` (or Bearer header / cookie). No/invalid/blocked token → `connect_error`.
- Server-joined rooms: `user:<id>`, `role:<role>`; `booking:subscribe {bookingId}` joins `booking:<id>` **only for owner/admin**.

  | Event (server → client) | Who receives |
  |---|---|
  | `connected` `{user, unreadCount}` | the connecting user |
  | `job:new` | provider, when a booking is requested |
  | `booking:status` `{_id, trackingNumber, from, to, status, ...}` | customer, provider, booking room |
  | `booking:payment` `{paymentStatus}` | booking room |
  | `notification:new` `{notification, unreadCount}` | recipient |
  | `notification:count` `{unreadCount}` | recipient (after mark-as-read, all devices) |
  | `admin:booking` | all admins |
- Notifications stored in MongoDB (`/api/notifications`): `GET /?unread=true`, `GET /unread-count`, `PATCH /:id/read`, `PATCH /read-all`.

### 5. Simulated wallet payment (`/api/wallet`, `/api/payments`)
- `GET /wallet`, `GET /wallet/transactions`, `POST /wallet/topup` (customer, `Idempotency-Key` header).
- `POST /payments/bookings/:id/pay` with header **`Idempotency-Key: <uuid>`** (only after the provider accepted and confirmed the price).
- **No double charge**, three layers: (1) same key → original result replayed (`200, replayed: true`), (2) atomic `paymentStatus: "unpaid"` condition on the booking, (3) unique indexes on `Payment.booking` and `idempotencyKey`. All writes (wallet debit, ledger entry, payment, booking) run in **one MongoDB transaction**. Tested: 5 parallel requests with the same key → one 201, four 200, wallet debited once.
- Cancelling a paid booking → automatic, idempotent refund to the wallet.
- `GET /payments/bookings/:id/receipt` → receipt JSON with **QR code** (data URL) to the public tracking page. `GET /payments` role-scoped.

### 6. Admin dashboard (`/api/admin`, admin only)
- `GET /dashboard?from=&to=&category=&area=&service=` → bookings by status / category / area / channel / month, top services, top providers; simulated revenue (total, by month / category / area / method, refunds, average ticket), fraud-flagged payments, user counts.
- Search & filters: `GET /api/bookings` (admin sees all), `GET /api/payments?flagged=true`, `GET /api/users/admin/all`, `GET /api/providers/admin/applications`.

## Stretch goals implemented
- **QR code on each receipt** → public tracking page with limited info (`/api/bookings/track/:tn`).
- **Reviews with rating aggregation:** `POST /api/bookings/:id/review` (completed, one per booking), `GET /api/providers/:id/reviews` (average + 1–5 distribution). Rating is recomputed from reviews.
- **CSV export:** `GET /api/admin/reports/bookings.csv`, `GET /api/admin/reports/payments.csv` (same filters, streamed, Excel-safe).
- **Provider availability calendar with slot conflicts prevented:** `GET /api/providers/:id/availability?from=&days=` (shows `booked`), `PUT /api/providers/me/availability`; bookings outside the calendar are rejected, double booking blocked by a unique index.

---

## Sahulat Data Pack import (`npm run import:data`)
Reads `../Sahulat_Data_Pack/clean` (or `DATA_PACK_DIR`). Idempotent (`externalId` / `legacyId`).

| File | Imported as |
|---|---|
| `services.csv` | `src/config/catalog.js` (17 services, codes S001–S017, 4 categories) |
| `customers.csv` | 1,200 customer users |
| `providers.json` | 180 provider users + profiles (`verified` flag → verified/pending) |
| `bookings.csv` | 8,073 bookings, tracking numbers by `booked_at` (SH-2025-0001…4203, SH-2026-0001…3870) |
| `payments.csv` | 5,088 payments (receipt = payment_id), 59 `isFlaggedFraud` |
| `reviews.csv` | 2,274 reviews → provider ratings recomputed |
| `provider_availability.csv` | 1,260 provider-day calendars (6–12 Dec 2026) |

Mapping decisions: `Pending → Requested`, `No-show → Cancelled` (reason "Provider no-show", `cancelledBy: system`).
Imported bookings have two history entries (`byRole: system`): Requested at `booked_at` and the final status — intermediate steps are not in the data, so none were invented.
The `messy/` files are not imported (they are for data-cleaning tracks).

---

## Postman
Import `postman/Sahulat.postman_collection.json`, set collection variables `seedPassword` (= `SEED_PASSWORD`) and
`adminInviteCode`, run the three **Login** requests (tokens are saved automatically), then follow folders in order.

## Environment variables
See `.env.example`. Required: `MONGO_URI`, `JWT_SECRET`, `SEED_PASSWORD`; `ADMIN_SIGNUP_CODE` (empty = admin sign-up disabled);
`IMAGEKIT_PRIVATE_KEY` for document uploads; `CLIENT_URL` for CORS + QR tracking links.

## Known limitations (honest list)
- **Socket.IO needs a long-running server** (`npm start` on Render/Railway/VM). On Vercel (serverless `api/index.js`) REST works and notifications are still stored, but live sockets don't.
- **Document URLs on ImageKit are public links.** The API only returns them to the owner/admin, but production should use private/signed URLs.
- The task paper names Cloudinary; this project uses **ImageKit** for the same role (Multer → cloud storage).
- Payments are simulated: providers are not paid out, and top-up has no real gateway.
- Tracking/receipt numbers can have gaps when a request loses a race (number reserved, insert rejected) — normal for counters.
- Rate limiter is in-memory (per instance).
- Legacy demo routes from the starter template (`/api/products`, `/cart`, `/orders`, `/posts`, `/contact`, `/chat`) are still present but are not part of Sahulat.

## AI tools declaration
This backend was built during the event with **Claude Code (Anthropic)** as an AI coding assistant, as allowed by the rules.
All code was reviewed, run and tested live (see `npm run demo`), and I can explain every part of it.
