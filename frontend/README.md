# Sahulat Frontend (React + Vite + Tailwind)

Sahulat platform ka client: customers book karte hain, providers jobs live manage karte hain, admins marketplace chalate hain.
Backend: `../backend` (Express + MongoDB + Socket.IO).

**Stack:** React 19 · Vite · Tailwind CSS v4 · React Router · Context (auth + socket) · TanStack Query · Axios · React Hook Form + Zod · socket.io-client · Recharts

## Local chalane ke liye
1. Backend chalao (`cd ../backend && npm run dev`, port 3000)
2. `npm install`
3. `cp .env.example .env` (`VITE_API_URL=http://localhost:3000`)
4. `npm run dev` -> http://localhost:5173
5. Backend `.env` mein `CLIENT_URL` mein `http://localhost:5173` hona chahiye (CORS + socket + QR links)

Demo accounts backend ke `npm run seed:users` se bante hain (`customer@sahulat.test`, `provider@sahulat.test`, `admin@sahulat.test`, password = backend ka `SEED_PASSWORD`).

## Pages
| Route | Role | Kya hai |
|---|---|---|
| `/` | public | Landing: services, features, how it works, track box |
| `/track/:trackingNumber` | public | QR receipt wala tracking page (limited info, 30 sec refresh) |
| `/login`, `/signup` | guest | Signup par Customer / Provider / Admin (admin = invite code) |
| `/dashboard` | all | Customer: wallet + bookings · Provider: status + jobs · Admin: dashboard (filters, charts, CSV) |
| `/dashboard/services`, `/services/:id` | customer | Verified providers (filters), profile, reviews, calendar slots, booking form |
| `/dashboard/bookings`, `/bookings/:id` | all | Role-scoped list; detail = live tracking, status actions, history, pay, review |
| `/dashboard/bookings/:id/receipt` | owner/admin | Receipt + QR code, print / save PDF |
| `/dashboard/wallet` | customer | Balance, simulated top-up, transactions |
| `/dashboard/provider/apply` | provider | Documents upload (Multer), status, re-apply, profile edit |
| `/dashboard/provider/availability` | provider | Weekly slot calendar (booked slots locked) |
| `/dashboard/admin/providers` | admin | Verify / reject with documents |
| `/dashboard/admin/payments` | admin | Payments, fraud-flag filter, CSV |
| `/dashboard/admin/users` | admin | Users, role filter, block / unblock |
| `/dashboard/notifications` | all | Stored notifications, unread filter, mark read |

## Real-time (Socket.IO)
`context/SocketProvider.jsx` login ke baad `io(VITE_API_URL, { auth: { token } })` se connect karta hai.
- `connected` / `notification:count` / `notification:new` → header bell ka unread count + toast
- `job:new`, `booking:status`, `booking:payment`, `admin:booking` → react-query data refresh (page reload ki zaroorat nahi)
- Booking detail page `booking:subscribe` bhejta hai (server sirf owner/admin ko room join karne deta hai)
- Header mein **Live / Offline** dikhta hai. Socket na chale to bhi REST se sab data aata hai.

## Security notes
- Role ke hisaab se menu aur routes chhupte hain, lekin **asli check backend karta hai** (RBAC + ownership). Frontend sirf UX hai.
- Token `localStorage` mein (`sahulat_token`) aur `Authorization: Bearer` header mein jata hai. 401 par khud logout.
- Payment aur top-up par har attempt ke liye ek `Idempotency-Key` (UUID). "Try again" wahi key bhejta hai, is liye double charge nahi hota.
- CSV export token ke saath blob download hota hai (seedha link nahi).

## Structure
```
src/
  config/        env, site naam, catalog (17 services, areas, statuses)
  lib/           axios (api.js), format, queryKeys, storage
  services/      provider, booking, wallet, notification, admin, auth
  context/       AuthProvider, SocketProvider
  hooks/         useAuth, useSocket, useDebounce
  routes/        AppRoutes, ProtectedRoute (role check), GuestRoute
  components/    ui, layout (sidebar, bell), booking (timeline), charts, common
  pages/         landing, auth, public, dashboard, customer, provider, admin, shared
```

## Deploy (Vercel)
- Framework Vite, build `npm run build`, output `dist`; `vercel.json` refresh par 404 se bachata hai
- Env: `VITE_API_URL=https://<backend>.onrender.com` (sockets ke liye backend Render par)
- Backend ke `CLIENT_URL` mein frontend ka URL add karo

## Known limitations
- Public tracking page par socket nahi (login nahi hota), woh har 30 sec refresh karta hai.
- Catalog (services/areas) backend ki copy hai (`src/config/catalog.js`); backend badle to yeh bhi badalna hoga.
- Admin dashboard ka chart bundle (Recharts) bada hai, isliye alag chunk mein lazy load hota hai.
