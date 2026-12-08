import 'dotenv/config';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { Availability, Booking, Service, StatusLog, User } from './models.js';

const uri = process.env.MONGO_URI;
if (!uri || new URL(uri).pathname !== '/sahulat_demo') {
  throw new Error('Demo seed only accepts a MONGO_URI ending in /sahulat_demo');
}

await mongoose.connect(uri);

const password = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
const users = {};
for (const user of [
  { role: 'admin', name: 'Sahulat Demo Admin' },
  { role: 'customer', name: 'Demo Customer', area: 'Gulshan-e-Iqbal', wallet: 5000 },
  { role: 'provider', name: 'Demo Provider', providerStatus: 'verified', serviceId: 'S001', areas: ['Gulshan-e-Iqbal'], rating: 4.8, reviewCount: 6 },
]) {
  const email = `demo-${user.role}@example.invalid`;
  users[user.role] = await User.findOneAndUpdate(
    { email },
    { $setOnInsert: { ...user, email, password } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
}

await Service.updateOne(
  { sid: 'S001' },
  { $setOnInsert: { sid: 'S001', category: 'Home Services', name: 'Plumbing', min: 500, max: 2500 } },
  { upsert: true },
);

const dates = [1, 2].map((days) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date;
});
const bookings = [
  { tracking: 'SH-2026-9001', status: 'Requested', provider: null, scheduledFor: dates[0] },
  { tracking: 'SH-2026-9002', status: 'Completed', provider: users.provider._id, scheduledFor: dates[1] },
];

for (const booking of bookings) {
  let saved = await Booking.findOne({ tracking: booking.tracking });
  if (!saved) {
    saved = await Booking.create({
      ...booking,
      customer: users.customer._id,
      service: 'S001',
      serviceName: 'Plumbing',
      category: 'Home Services',
      area: 'Gulshan-e-Iqbal',
      address: 'Demo address',
      price: 1500,
      channel: 'Demo',
    });
  }
  if (!(await StatusLog.exists({ booking: saved._id, status: 'Requested' }))) {
    await StatusLog.create({ booking: saved._id, status: 'Requested', by: users.customer._id });
  }
  if (saved.status !== 'Requested' && !(await StatusLog.exists({ booking: saved._id, status: saved.status }))) {
    await StatusLog.create({ booking: saved._id, status: saved.status, by: users.provider._id });
  }
}

const slotDate = dates[0].toISOString().slice(0, 10);
await Availability.updateOne(
  { provider: users.provider._id, date: slotDate, slot: '10:00' },
  { $setOnInsert: { booked: false } },
  { upsert: true },
);

console.log('Initialized isolated demo accounts and sample bookings in sahulat_demo.');
await mongoose.disconnect();
