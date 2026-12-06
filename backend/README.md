# Hackathon Backend (Express + MongoDB + ImageKit + Google Login)

## Setup (5 min)
1. `npm install`
2. `cp .env.example .env` aur saari values bharo (neeche dekho)
3. `npm run dev` -> http://localhost:5000
4. Admin banane ke liye `.env` mein ADMIN_* bharo, phir `npm run seed:admin`

## .env mein kya badalna hai (naye project ke liye)
| Variable | Kahan se milega |
|---|---|
| `MONGO_URI` | Atlas > Connect > Drivers. URI mein **database ka naam zaroor likho** (`.net/my_hackathon_db?...`) |
| `JWT_SECRET` | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `ADMIN_SIGNUP_CODE` | Koi bhi secret code. Signup par Admin role isi code se milta hai (khali = admin signup band) |
| `CLIENT_URL` | Frontend URL (local + deployed, comma se alag) |
| `GOOGLE_CLIENT_ID/SECRET` | Google Cloud Console > naya project > APIs & Services > Credentials > OAuth client (Web) |
| `GOOGLE_CALLBACK_URL` | `<BACKEND_URL>/api/users/google/callback` (Google Console ke Authorized redirect URIs mein bhi EXACT yahi) |
| `IMAGEKIT_PRIVATE_KEY` | ImageKit dashboard > Developer options |
| `IMAGEKIT_FOLDER` | Is project ka folder, jaise `/my-hackathon` (andar `products/`, `posts/` khud ban jayenge) |

## API
Auth (`/api/users`): `POST /register` (body: username, email, password, role=customer|provider|admin, inviteCode, phone, area), `POST /login`, `POST /logout`, `GET /me`, `GET /google`, `GET /google/callback`, admin: `GET /admin/all?role=&q=&page=`, `PATCH /admin/:id/status` (body: isActive)
Products (`/api/products`): `GET /fetch?q=&page=&limit=`, `GET /fetch/:id`, admin: `POST /create`, `PUT /edit/:id`, `DELETE /delete/:id` (form-data, field `image`)
Cart (`/api/cart`): `GET /`, `POST /create`, `PUT /edit/:productId`, `DELETE /delete/:productId`
Orders (`/api/orders`): `POST /create`, `GET /my-orders`, admin: `GET /admin/all`, `PATCH /admin/:id/status`
Contact (`/api/contact`): `POST /`, admin: `GET /`, `PATCH /:id/status`
Posts (`/api/posts`): `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id` <- yeh **reference CRUD** hai, naya resource banane ke liye copy karo

Token cookie (`token`) ya header `Authorization: Bearer <token>` dono se chalta hai.

## Naya resource kaise banayein (hackathon mein)
`models/post.model.js`, `controllers/post.controller.js`, `routes/post.route.js` ko copy karo, naam/fields badlo, `src/app.js` mein `app.use("/api/xyz", xyzRoute)` add karo.

## Deploy (Vercel)
Backend ke Vercel project ki Environment Variables mein `.env` ki saari values daalo. Frontend alag domain par ho to `CLIENT_URL` mein uska URL do.
Orders transactions use karte hain, isliye MongoDB Atlas (replica set) chahiye, local standalone mongod par order create nahi hoga.

## Roles & RBAC (Sahulat)
| Role | Kaise banta hai | Kya kar sakta hai |
|---|---|---|
| `customer` | Signup (default) | Bookings, apna data |
| `provider` | Signup par `role: "provider"` | Apni jobs manage karna |
| `admin` | Signup par `role: "admin"` + sahi `inviteCode` (= `ADMIN_SIGNUP_CODE`) | Marketplace, users block/unblock |

Middleware (`src/middlewares/auth.middleware.js`):
- `verifyToken` – JWT check + user DB se load (role DB se aata hai, blocked user ka token reject)
- `authorize("provider", "admin")` – role check (shortcuts: `adminOnly`, `providerOnly`, `customerOnly`)
- `checkOwnership({ model, ownerFields: ["customer", "provider"] })` – resource sirf owner ya admin access kare (`req.resource` set hota hai)

Seed users: `.env` mein `SEED_PASSWORD` set karo, phir `npm run seed:users` → `admin@sahulat.test`, `provider@sahulat.test`, `customer@sahulat.test` (sab ka password = `SEED_PASSWORD`).

## Provider onboarding (`/api/providers`)
Flow: provider apply karta hai (documents ke saath) → status `pending` → admin `verify` ya `reject` (reason ke saath) → reject hua to provider dobara apply kar sakta hai → `verified` providers hi customers ko dikhte hain (`isVerified: true` = Verified badge).

| Kaun | Endpoint | Note |
|---|---|---|
| provider | `POST /apply` | multipart: `businessName`, `services` (codes, jaise `S003,S002`), `areas`, `experienceYears`, `hourlyRate`, files `cnicFront`*, `cnicBack`*, `certificate` (JPG/PNG/WEBP/PDF, 5 MB) |
| provider | `GET /me`, `PATCH /me` | apna profile + documents; PATCH status/documents nahi badalta |
| admin | `GET /admin/applications?status=pending&category=&q=` | `countsByStatus` bhi milta hai |
| admin | `GET /admin/:id` | documents + poori review history |
| admin | `PATCH /admin/:id/verify` (body: `note`), `PATCH /admin/:id/reject` (body: `reason`*) | atomic status change; verified ka badge reject se wapas liya ja sakta hai |
| public | `GET /?service=S003&category=Health&area=&q=&sort=rate`, `GET /:id`, `GET /categories` | sirf verified; documents kabhi public nahi |

`reviewHistory` sirf append hota hai (kis ne, kab, kyun) — audit trail.
Storage: Multer (memory) → ImageKit (`<IMAGEKIT_FOLDER>/provider-docs/<userId>/`). Paper Cloudinary kehta hai; same kaam ImageKit se ho raha hai.
**Known issue:** ImageKit URLs public hain — URL jis ke paas ho woh document dekh sakta hai. API sirf owner/admin ko URL deti hai, lekin production mein private/signed URLs chahiye.

## Sahulat Data Pack import
`npm run seed:users` ke baad `npm run import:data` (folder: `../Sahulat_Data_Pack/clean`, ya `DATA_PACK_DIR` env).
- 17 services (S001–S017, 4 categories) `src/config/catalog.js` mein, data pack ki `services.csv` ke mutabiq. Provider profiles bhi inhi codes ko use karte hain.
- `customers.csv` → 1200 customers (login: CSV wala email), `providers.json` → 180 providers (`p0001@provider.sahulat.test`; 141 verified, 39 pending), `bookings.csv` → 8073 bookings, `payments.csv` → `paymentStatus: paid`. Sab ka password = `SEED_PASSWORD`.
- Status mapping: `Pending→Requested`, `No-show→Cancelled` (reason "Provider no-show"). Imported history mein do entries hain (`byRole: system`): Requested (booked_at) aur final status. Beech ke steps data pack mein nahi hain, isliye banaye nahi gaye.
- Tracking numbers `booked_at` ke order se: SH-2025-0001…4203, SH-2026-0001…3870. App ki nayi bookings aage se chalti hain.
- Script dobara chalana safe hai (`externalId` / `legacyId` se duplicate nahi banta). `messy/` files import nahi hoti (woh data-cleaning tracks ke liye hain).

## Booking lifecycle (`/api/bookings`)
Statuses: `Requested → Accepted → On the way → In Progress → Completed`, aur `Cancelled`.

| From → To | Kaun |
|---|---|
| Requested → Accepted | provider (final quote `quotedPrice`, service range ke andar) |
| Accepted → On the way → In Progress → Completed | provider |
| Requested/Accepted → Cancelled | customer, provider, admin (reason zaroori) |
| On the way/In Progress → Cancelled | sirf admin |

| Endpoint | Kaun | Note |
|---|---|---|
| `POST /` | customer | `providerId` (ProviderProfile id), `serviceCode`, `scheduledFor` (YYYY-MM-DD), `slot` (HH:MM), `area`, `address`, `notes`. Sirf verified provider, jo yeh service deta ho aur us area mein kaam karta ho. |
| `GET /` | sab | customer → apni, provider → apne jobs, admin → sab. Filters: `status, category, service, area, q (tracking no), from, to, sort=scheduled, page, limit` |
| `GET /:id`, `GET /:id/history` | owner / admin | `allowedNext` batata hai ke yeh user agla kaunsa status de sakta hai |
| `PATCH /:id/status` | role + ownership | body: `status`, `reason` (cancel), `quotedPrice` (accept), `note` |
| `GET /track/:trackingNumber` | public | limited info (koi naam, phone, address ya price nahi), QR receipt ke liye |

Security aur integrity:
- **Tracking number:** atomic counter (`counters` collection, `$inc`), isliye duplicate nahi banta. Race mein haarne wali request ka number zaya ho jata hai (gap), jo normal hai.
- **Status change atomic hai** (`findOneAndUpdate` mein `status: from` ki shart). Do log ek saath badlein to doosre ko 409 milta hai.
- **Slot conflict:** `slotKey` par unique index (provider|date|slot). Cancel karne par slot free ho jata hai.
- **History append-only:** koi edit/delete route nahi hai. Model hooks bhi `$set` / `$pull` / replace aur `save()` se purani entries badalna block karte hain; sirf `$push` allowed hai.
- Har status change par `appEvents` (`src/services/events.js`) event emit hota hai. Socket.IO task isi ko sunega.
