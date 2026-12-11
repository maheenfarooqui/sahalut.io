# Sahulat: One App for Everyday Services

A services marketplace where customers book home, health, bill and tutoring services, providers manage jobs in real time, and admins run the platform. Built for **FemHack 2026**, where it reached the interview round.

**Live demo:** https://sahalut-io.vercel.app

## Screenshots

| Landing | Services |
| --- | --- |
| ![Landing page](docs/screenshots/landing.jpg) | ![Service categories](docs/screenshots/services.jpg) |

## What it does

- **Customers** book a verified provider, pay from a simulated wallet, track every step and get a receipt with a QR code.
- **Providers** apply, get verified by an admin, set their availability and accept or reject jobs.
- **Admins** see bookings, revenue and fraud-flagged payments, verify providers and export CSV reports.

## Engineering highlights

- **No double charge:** wallet payments use an idempotency key, an atomic status check and unique indexes, all inside one MongoDB transaction. Five parallel requests with the same key debit the wallet once.
- **Role and ownership checks on the server** for every sensitive action (JWT + bcrypt, Google sign-in).
- **Real-time updates with Socket.IO:** booking status, new jobs and notifications are pushed to the right user rooms.
- **No double booking:** provider availability calendar with a unique index on time slots.
- Public order tracking page, reviews with rating aggregation, and CSV export.

## Tech stack

| Frontend | Backend |
| --- | --- |
| React, Vite, Tailwind CSS, React Hook Form, Zod, Socket.IO client | Node.js 20, Express 5, MongoDB Atlas, Mongoose, Socket.IO, JWT, bcrypt, Multer, ImageKit, QRCode |

## Project structure

```text
frontend/            React app (landing, auth, customer, provider and admin dashboards)
backend/             Express API + Socket.IO server, Postman collection, seed scripts
Sahulat_Data_Pack/   Hackathon dataset (services, customers, providers) used by the importer
```

## Run locally

1. **Backend:** follow [backend/README.md](backend/README.md) (needs a MongoDB Atlas replica set). Seed demo users with `npm run seed:admin` and `npm run seed:users`, then `npm run dev`.
2. **Frontend:** follow [frontend/README.md](frontend/README.md). Set `VITE_API_URL`, and optionally `VITE_DEMO_PASSWORD` (the same `SEED_PASSWORD` used for seeding) to show one-click demo logins on the login page.

The full API reference, Socket.IO events and known limitations are in [backend/README.md](backend/README.md).

## Author

Built by **Maheen Zuhra**, Full-Stack Developer (MERN & Next.js). Portfolio: https://maheen-zuhra-portfolio.vercel.app
