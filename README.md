# Sahulat – Services Platform (MERN + Socket.IO)
FemHack 2026 · Task MWAD-F · Individual build

## Run it
Needs Node 18+ and MongoDB running locally (or an Atlas URI in `server/.env`). Before seeding, add authorized CSV files to `server/data/` and set `SEED_PASSWORD` in `server/.env`.
```bash
cd server && npm install && cp .env.example .env && npm run seed && npm run dev   # seed loads the Data Pack   # API on :5000
cd client && npm install && cp .env.example .env && npm run dev                   # UI on :5173
```
## Seed data
The seed script expects authorized CSV files under `server/data/`. Those contact-data files are intentionally not included in this public repository. Add your authorized data pack locally before running `npm run seed`; the policy FAQ used by `GET /api/faq` is included.
Stretch goals now done: **reviews with rating aggregation** and **provider availability with slot conflicts prevented** (atomic slot claim + unique index; slot is freed on cancel).
Booking price = middle of the service's catalogue range (estimate set by the server).

## Seeded users
| Role | Email |
|---|---|
| Admin | admin@sahulat.pk |
| Customer (wallet Rs 5000) | customer@sahulat.pk |
| Provider (verified, Plumbing, Gulshan) | provider@sahulat.pk |
| Provider (pending application) | pending@sahulat.pk |
Set a unique `SEED_PASSWORD` of at least 12 characters in `server/.env` before running the seed command; it will be used for seeded accounts. Admin sign-up needs the `ADMIN_INVITE` environment variable set in the server environment. Keep both values private and do not commit them.

## Public demo
The public demo must use the separate `sahulat_demo` database, never the production database. Initialize its synthetic accounts and sample bookings with `npm --prefix server run seed:demo` after setting `MONGO_URI` to the isolated database. Demo login is enabled only in the dedicated demo deployment with `DEMO_MODE=true`.
Vercel's serverless API uses REST polling for notifications; configure `VITE_SOCKET_URL` only when a persistent Socket.IO server is available.

## Architecture
```mermaid
flowchart LR
  UI[React + Vite + Tailwind] -- REST/Axios + JWT --> API[Express API]
  UI -- Socket.IO + JWT --> IO[Socket.IO server]
  API --- IO
  API --> DB[(MongoDB: users, bookings, statuslogs, payments, notifications)]
  API --> FS[(Multer: uploads/ folder)]
```
## Core tasks
1. **Auth + RBAC** – bcrypt + JWT; `auth` middleware loads user, `role()` middleware checks role, each route checks ownership (customer owns booking, provider assigned/matching category, admin all).
2. **Providers** – apply with documents (Multer, image/PDF, 5 MB) → admin verifies/rejects → "✔ Verified" badge for customers.
3. **Bookings** – tracking `SH-2026-0001` (atomic counter); strict status flow Requested → Accepted → On the way → In Progress → Completed (+ Cancelled by customer before "On the way"). History is in a separate `StatusLog` collection with update/delete blocked by hooks. Accept uses an atomic update so two providers cannot take the same job.
4. **Socket.IO** – socket connects only with a valid JWT; private room per user; events `booking:update`, `job:new`, `notification`. Notifications are saved in MongoDB with unread count + mark-as-read.
5. **Wallet** – `POST /api/bookings/:id/pay` needs an `Idempotency-Key` header. `Payment.booking` is unique and the balance check + deduction is one atomic query, so a retry returns the same receipt and never charges twice. Receipt page per booking.
6. **Admin dashboard** – bookings by status/category/area, simulated revenue, search + filters.

## Docs
Postman collection: `postman_collection.json` (login first, copy token into the `token` variable).

## AI tools declared
Built with help from Claude (Anthropic). I reviewed the code and can explain it.

## Known limitations (honest list)
- Not tested with a live MongoDB in the build environment; the client builds (`vite build`) and server files pass syntax check.
- Uploads are stored on local disk (`server/uploads`), not Cloudinary.
- Uses `bcryptjs` (same bcrypt algorithm, pure JS).
- Stretch goals still not done: QR tracking page, CSV/PDF export. Reviews and availability (slot conflicts) are done.
- Slots in the Data Pack only cover 6-12 Dec 2026; after that only the open-booking flow (any provider) works.
- Seeded history is simplified (Requested + final status), not a full step-by-step chain.
- Seed was dry-run against a mocked DB (all references resolve, no bad dates); not run on a live MongoDB here.
