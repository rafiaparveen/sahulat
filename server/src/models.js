import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const ref = (n) => ({ type: Schema.Types.ObjectId, ref: n });

export const STATUSES = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'];

export const User = model('User', new Schema({
  ref: String,                                                     // id from the Data Pack (C00001 / P0001)
  name: String, phone: String, language: String, area: String,
  email: { type: String, unique: true, lowercase: true }, password: String,
  role: { type: String, enum: ['customer', 'provider', 'admin'], default: 'customer' },
  wallet: { type: Number, default: 5000 },                         // simulated Sahulat Wallet (PKR)
  providerStatus: { type: String, enum: ['none', 'pending', 'verified', 'rejected'], default: 'none' },
  providerDecisionAt: Date, providerDecisionBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  serviceId: String, areas: [String], docs: [String], years: Number,
  rating: { type: Number, default: 0 }, reviewCount: { type: Number, default: 0 },   // rating aggregation
}, { timestamps: true }));

export const Service = model('Service', new Schema({
  sid: { type: String, unique: true }, category: String, name: String, min: Number, max: Number,
}));

export const Booking = model('Booking', new Schema({
  tracking: { type: String, unique: true }, ref: String,
  customer: ref('User'), provider: { ...ref('User'), default: null },
  service: String, serviceName: String, category: String,         // category = group (Home Services, Health, ...)
  area: String, address: String, price: Number, channel: String, scheduledFor: Date, slot: String,
  status: { type: String, enum: STATUSES, default: 'Requested' },
  paid: { type: Boolean, default: false }, reviewed: { type: Boolean, default: false },
}, { timestamps: true }));

const av = new Schema({ provider: ref('User'), date: String, slot: String, booked: { type: Boolean, default: false }, booking: { ...ref('Booking'), default: null } });
av.index({ provider: 1, date: 1, slot: 1 }, { unique: true });
export const Availability = model('Availability', av);

export const Review = model('Review', new Schema({
  booking: { ...ref('Booking'), unique: true }, provider: ref('User'), customer: ref('User'),
  rating: { type: Number, min: 1, max: 5 }, comment: String,
}, { timestamps: true }));

const logSchema = new Schema({ booking: ref('Booking'), status: String, by: ref('User') },
  { timestamps: { createdAt: 'at', updatedAt: false } });
['updateOne', 'updateMany', 'findOneAndUpdate', 'findOneAndDelete', 'findOneAndReplace', 'deleteOne', 'deleteMany', 'replaceOne']
  .forEach((h) => logSchema.pre(h, function () { throw new Error('Status history is immutable'); }));
logSchema.pre('save', function (next) { next(this.isNew ? undefined : new Error('Status history is immutable')); });
export const StatusLog = model('StatusLog', logSchema);

export const Payment = model('Payment', new Schema({
  booking: { ...ref('Booking'), unique: true }, user: ref('User'), key: String, amount: Number,
  method: { type: String, default: 'Sahulat Wallet' }, flagged: { type: Boolean, default: false },   // flagged = fraud label from Data Pack
}, { timestamps: true }));

export const Notification = model('Notification', new Schema({
  user: ref('User'), text: String, booking: ref('Booking'), read: { type: Boolean, default: false },
}, { timestamps: true }));

const Counter = model('Counter', new Schema({ _id: String, seq: Number }));
export async function nextTracking() {
  const c = await Counter.findOneAndUpdate({ _id: 'booking' }, { $inc: { seq: 1 } }, { upsert: true, new: true });
  return `SH-2026-${String(c.seq).padStart(4, '0')}`;
}
