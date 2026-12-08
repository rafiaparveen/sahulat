import 'dotenv/config';
import fs from 'fs';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { parse } from 'csv-parse/sync';
import { User, Service, Booking, StatusLog, Payment, Review, Availability } from './models.js';

const D = fileURLToPath(new URL('../data/', import.meta.url));
const csv = (f) => parse(fs.readFileSync(D + f), { columns: true, skip_empty_lines: true, trim: true });
const dt = (s) => new Date(s.length <= 10 ? s + 'T00:00:00Z' : s.replace(' ', 'T') + 'Z');
const oid = () => new mongoose.Types.ObjectId();
const seedPassword = process.env.SEED_PASSWORD;
if (!seedPassword || seedPassword.length < 12) throw new Error('SEED_PASSWORD must be set to a unique password of at least 12 characters');

await mongoose.connect(process.env.MONGO_URI);
await mongoose.connection.dropDatabase();
await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));   // recreate unique indexes
const pw = await bcrypt.hash(seedPassword, 10);                                    // one hash for all synthetic users
const now = new Date();
const base = (o) => ({ password: pw, wallet: 5000, providerStatus: 'none', areas: [], docs: [], rating: 0, reviewCount: 0, createdAt: now, updatedAt: now, __v: 0, ...o });

const services = csv('services.csv').map((s) => ({ sid: s.service_id, category: s.category, name: s.service_name, min: +s.min_price_pkr, max: +s.max_price_pkr }));
await Service.collection.insertMany(services);
const svc = Object.fromEntries(services.map((s) => [s.sid, s]));

const bk = csv('bookings.csv'), pays = csv('payments.csv'), revs = csv('reviews.csv');
const bProv = Object.fromEntries(bk.map((b) => [b.booking_id, b.provider_id]));
const bCust = Object.fromEntries(bk.map((b) => [b.booking_id, b.customer_id]));
const reviewCount = {}; revs.forEach((r) => { const p = bProv[r.booking_id]; reviewCount[p] = (reviewCount[p] || 0) + 1; });

// 3. users: demo accounts + 1200 customers + 180 providers (39 unverified => pending in admin queue)
const U = new Map(); const demoProvider = oid();
const users = [
  base({ name: 'Admin Sahulat', email: 'admin@sahulat.pk', role: 'admin' }),
  base({ name: 'Ayesha Customer', email: 'customer@sahulat.pk', role: 'customer', area: 'Gulshan-e-Iqbal' }),
  base({ _id: demoProvider, name: 'Bilal Plumber', email: 'provider@sahulat.pk', role: 'provider', providerStatus: 'verified', serviceId: 'S003', areas: ['Gulshan-e-Iqbal', 'DHA', 'Clifton'], rating: 4.5 }),
  base({ name: 'Sara Electrician', email: 'pending@sahulat.pk', role: 'provider', providerStatus: 'pending', serviceId: 'S002', areas: ['DHA'] }),
];
csv('customers.csv').forEach((c) => { const _id = oid(); U.set(c.customer_id, _id);
  users.push(base({ _id, ref: c.customer_id, name: c.full_name, email: c.email, phone: c.phone, area: c.area, language: c.preferred_language, role: 'customer', createdAt: dt(c.signup_date) })); });
const providers = csv('providers.csv');
providers.forEach((p) => { const _id = oid(); U.set(p.provider_id, _id);
  users.push(base({ _id, ref: p.provider_id, name: p.provider_name, email: p.provider_id.toLowerCase() + '@sahulat.pk', role: 'provider',
    providerStatus: p.verified === 'True' ? 'verified' : 'pending', serviceId: p.service_id, areas: p.areas_served.split(';'),
    rating: +p.rating_avg, reviewCount: reviewCount[p.provider_id] || 0, years: +p.years_experience, createdAt: dt(p.joined_date) })); });
await User.collection.insertMany(users);


const paid = new Set(pays.map((p) => p.booking_id)), reviewed = new Set(revs.map((r) => r.booking_id));
const BID = new Map(); const mapStatus = { Pending: 'Requested', 'No-show': 'Cancelled' };
const bookings = bk.map((b, i) => {
  const _id = oid(); BID.set(b.booking_id, _id); const s = svc[b.service_id]; const at = dt(b.booked_at);
  return { _id, tracking: 'SH-2026-' + String(i + 1).padStart(4, '0'), ref: b.booking_id, customer: U.get(b.customer_id), provider: U.get(b.provider_id),
    service: b.service_id, serviceName: s.name, category: s.category, area: b.area, address: 'On file', price: +b.quoted_price_pkr, channel: b.channel,
    status: mapStatus[b.status] || b.status, paid: paid.has(b.booking_id), reviewed: reviewed.has(b.booking_id), scheduledFor: dt(b.scheduled_for), createdAt: at, updatedAt: at, __v: 0 };
});
await Booking.collection.insertMany(bookings);
await mongoose.connection.collection('counters').insertOne({ _id: 'booking', seq: bookings.length });   // new bookings continue the numbering
const logs = [];
bookings.forEach((b) => {
  logs.push({ booking: b._id, status: 'Requested', by: b.customer, at: b.createdAt });
  if (b.status !== 'Requested') logs.push({ booking: b._id, status: b.status, by: b.status === 'Cancelled' ? b.customer : b.provider, at: b.scheduledFor });
});
await StatusLog.collection.insertMany(logs);

await Payment.collection.insertMany(pays.map((p) => ({ booking: BID.get(p.booking_id), user: U.get(bCust[p.booking_id]), key: 'seed-' + p.payment_id, amount: +p.amount_pkr,
  method: p.method, flagged: p.is_flagged_fraud === '1', createdAt: dt(p.paid_at), updatedAt: dt(p.paid_at), __v: 0 })));
await Review.collection.insertMany(revs.map((r) => ({ booking: BID.get(r.booking_id), provider: U.get(bProv[r.booking_id]), customer: U.get(bCust[r.booking_id]),
  rating: +r.rating, comment: r.comment, createdAt: dt(r.reviewed_at), updatedAt: dt(r.reviewed_at), __v: 0 })));
const slots = csv('provider_availability.csv').map((a) => ({ provider: U.get(a.provider_id), date: a.date, slot: a.slot, booked: false, booking: null }));
for (let d = 6; d <= 12; d++) for (const s of ['09:00', '11:00', '13:00', '15:00', '17:00'])   // slots for the demo provider
  slots.push({ provider: demoProvider, date: `2026-12-${String(d).padStart(2, '0')}`, slot: s, booked: false, booking: null });
await Availability.collection.insertMany(slots);

console.log(`Seeded: ${users.length} users, ${services.length} services, ${bookings.length} bookings, ${logs.length} history rows, ${pays.length} payments, ${revs.length} reviews, ${slots.length} slots`);
console.log('Seeded demo accounts: admin@sahulat.pk, customer@sahulat.pk, provider@sahulat.pk, pending@sahulat.pk');
process.exit(0);
