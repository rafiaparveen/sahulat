import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import QRCode from 'qrcode';
import path from 'path';
import fs from 'fs';
import { User, Service, Booking, StatusLog, Payment, Notification, Availability, Review, nextTracking } from './models.js';
import { auth, role, wrap } from './middleware.js';
import { emit, notify, joinProviders } from './socket.js';

const faq = () => fs.readFileSync(new URL('../data/sahulat_policies_faq.md', import.meta.url), 'utf8');
const NEXT = { Requested: 'Accepted', Accepted: 'On the way', 'On the way': 'In Progress', 'In Progress': 'Completed' };
const uploadsDir = process.env.VERCEL === '1' ? '/tmp/sahulat-uploads' : 'uploads';
fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadsDir,
    filename: (q, f, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1e6) + path.extname(f.originalname)),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (q, f, cb) => cb(null, /image|pdf/.test(f.mimetype)),
});
const sign = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const clean = (u) => { const o = u.toObject(); delete o.password; return o; };
const bad = (res, msg, code = 400) => res.status(code).json({ message: msg });
const same = (a, b) => String(a) === String(b);
const r = Router();

/* ---------- 1. AUTH + RBAC ---------- */
r.post('/auth/register', wrap(async (req, res) => {
  const { name, email, password, role: rl, inviteCode } = req.body;
  if (!name || !email || !password || password.length < 6) return bad(res, 'Name, email and password (6+ chars) required');
  if (!['customer', 'provider', 'admin'].includes(rl)) return bad(res, 'Invalid role');
  if (rl === 'admin' && inviteCode !== process.env.ADMIN_INVITE) return bad(res, 'Valid invite code required for admin', 403);
  if (await User.findOne({ email })) return bad(res, 'Email already registered', 409);
  const u = await User.create({ name, email, role: rl, password: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: sign(u), user: clean(u) });
}));
r.post('/auth/login', wrap(async (req, res) => {
  const u = await User.findOne({ email: (req.body.email || '').toLowerCase() });
  if (!u || !(await bcrypt.compare(req.body.password || '', u.password))) return bad(res, 'Wrong email or password', 401);
  res.json({ token: sign(u), user: clean(u) });
}));
r.get('/auth/me', auth, (req, res) => res.json(clean(req.user)));
 r.patch('/auth/me', auth, wrap(async (req, res) => {
  const allowed = {};
  if (typeof req.body.name === 'string' && req.body.name.trim()) allowed.name = req.body.name.trim();
  if (typeof req.body.phone === 'string') allowed.phone = req.body.phone.trim();
  if (typeof req.body.language === 'string') allowed.language = req.body.language.trim();
  if (typeof req.body.area === 'string') allowed.area = req.body.area.trim();
  const u = await User.findByIdAndUpdate(req.user._id, allowed, { new: true, runValidators: true });
  res.json(clean(u));
}));
r.get('/meta', wrap(async (req, res) => {                           // service catalogue + areas (from Data Pack)
  res.json({ services: await Service.find().sort('sid'), areas: (await Booking.distinct('area')).sort() });
}));
r.get('/faq', (req, res) => res.json({ markdown: faq() }));
r.get('/health', (req, res) => { const mongo = User.db.readyState === 1 ? 'connected' : 'disconnected'; res.json({ status: mongo === 'connected' ? 'ok' : 'degraded', mongo, socket: 'ready', timestamp: new Date().toISOString() }); });          // policies / FAQ from Data Pack

r.post('/providers/apply', auth, role('provider'), upload.array('docs', 4), wrap(async (req, res) => {
  const { serviceId } = req.body;
  const areas = String(req.body.areas || '').split(',').map((a) => a.trim()).filter(Boolean);
  if (!(await Service.exists({ sid: serviceId })) || !areas.length) return bad(res, 'Valid service and at least one area required');
  if (!req.files?.length) return bad(res, 'Upload at least one document (image or PDF)');
  if (req.user.providerStatus === 'verified') return bad(res, 'Already verified', 409);
  Object.assign(req.user, { serviceId, areas, providerStatus: 'pending', docs: req.files.map((f) => '/uploads/' + f.filename) });
  await req.user.save();
  res.json(clean(req.user));
}));
r.get('/providers', auth, wrap(async (req, res) => {                // verified providers, best rated first
  const f = { role: 'provider', providerStatus: 'verified' };
  if (req.query.serviceId) f.serviceId = req.query.serviceId;
  if (req.query.area) f.areas = req.query.area;
  res.json(await User.find(f).sort('-rating').limit(50).select('name serviceId areas rating reviewCount years'));
}));
r.get('/providers/:id/slots', auth, wrap(async (req, res) => {       // free slots from today
  const today = new Date().toISOString().slice(0, 10);
  res.json(await Availability.find({ provider: req.params.id, booked: false, date: { $gte: today } }).sort('date slot').select('date slot'));
}));
r.get('/admin/providers', auth, role('admin'), wrap(async (req, res) => {
  res.json(await User.find({ role: 'provider', providerStatus: req.query.status || 'pending' }).select('-password'));
}));
r.patch('/admin/providers/:id', auth, role('admin'), wrap(async (req, res) => {
  const { status } = req.body;
  if (!['verified', 'rejected'].includes(status)) return bad(res, 'Status must be verified or rejected');
  const p = await User.findOneAndUpdate({ _id: req.params.id, role: 'provider', providerStatus: 'pending' }, { providerStatus: status, providerDecisionAt: new Date(), providerDecisionBy: req.user._id }, { new: true });
  if (!p) return bad(res, 'Pending provider not found', 404);
  if (status === 'verified') joinProviders(p.id);
  await notify(p.id, status === 'verified' ? 'You are now a verified Sahulat provider' : 'Your provider application was rejected');
  res.json(clean(p));
}));

r.post('/bookings', auth, role('customer'), wrap(async (req, res) => {
  const { serviceId, area, address, providerId, date, slot } = req.body;
  const svc = await Service.findOne({ sid: serviceId });
  if (!svc || !area || !address || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return bad(res, 'Service, area, address and date required');
  let provider = null, claimed = null;
  if (providerId) {
    provider = await User.findOne({ _id: providerId, role: 'provider', providerStatus: 'verified', serviceId });
    if (!provider) return bad(res, 'Chosen provider is not verified for this service');
    if (!slot) return bad(res, 'Pick a time slot');
    claimed = await Availability.findOneAndUpdate({ provider: provider._id, date, slot, booked: false }, { booked: true }, { new: true });
    if (!claimed) return bad(res, 'That slot was just taken, pick another', 409);
  }
  let b;
  try {
    b = await Booking.create({
      tracking: await nextTracking(), customer: req.user._id, provider: provider?._id || null, service: svc.sid, serviceName: svc.name, category: svc.category,
      area, address, slot, channel: 'App', scheduledFor: new Date(date), price: Math.round((svc.min + svc.max) / 20) * 10,   // estimate from catalogue range, set by server
    });
  } catch (e) { if (claimed) await Availability.updateOne({ _id: claimed._id }, { booked: false }); throw e; }
  if (claimed) await Availability.updateOne({ _id: claimed._id }, { booking: b._id });
  await StatusLog.create({ booking: b._id, status: 'Requested', by: req.user._id });
  const targets = provider ? [provider] : await User.find({ role: 'provider', providerStatus: 'verified', serviceId: svc.sid, areas: area });
  for (const t of targets) {
    await notify(t.id, `New ${svc.name} job ${b.tracking} in ${area}`, b._id);
    emit('user:' + t.id, 'job:new', b);
  }
  res.status(201).json(b);
}));

r.get('/bookings', auth, wrap(async (req, res) => {
  const u = req.user; const { q, status, category, area } = req.query;
  const f = {};
  if (u.role === 'customer') f.customer = u._id;
  else if (u.role === 'provider') f.$or = [{ provider: u._id }, { status: 'Requested', provider: null, service: u.serviceId, area: { $in: u.areas } }];
  if (status) f.status = status;
  if (category) f.category = category;
  if (area) f.area = new RegExp(area.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (q) f.tracking = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  res.json(await Booking.find(f).sort('-createdAt').limit(100).populate('customer provider', 'name'));
}));

async function loadAllowed(req, res) {
  const b = await Booking.findById(req.params.id).populate('customer provider', 'name');
  if (!b) { bad(res, 'Booking not found', 404); return null; }
  const u = req.user;
  const ok = u.role === 'admin' || same(b.customer._id, u._id) || (b.provider && same(b.provider._id, u._id));
  if (!ok) { bad(res, 'This booking is not yours', 403); return null; }
  return b;
}
r.get('/bookings/:id', auth, wrap(async (req, res) => {
  const b = await loadAllowed(req, res); if (!b) return;
  res.json({ booking: b, logs: await StatusLog.find({ booking: b._id }).sort('at').populate('by', 'name role'), payment: await Payment.findOne({ booking: b._id }), review: await Review.findOne({ booking: b._id }) });
}));

r.patch('/bookings/:id/status', auth, wrap(async (req, res) => {
  const { status } = req.body; const u = req.user;
  const b = await Booking.findById(req.params.id);
  if (!b) return bad(res, 'Booking not found', 404);
  let setProvider = false;
  if (u.role === 'customer') {
    if (!same(b.customer, u._id)) return bad(res, 'This booking is not yours', 403);
    if (status !== 'Cancelled' || !['Requested', 'Accepted'].includes(b.status)) return bad(res, 'You can only cancel before the provider is on the way');
  } else if (u.role === 'provider') {
    if (u.providerStatus !== 'verified') return bad(res, 'Provider not verified', 403);
    if (NEXT[b.status] !== status) return bad(res, `Invalid step: ${b.status} -> ${status}`);
    if (b.status === 'Requested') {
      if (b.service !== u.serviceId || !u.areas.includes(b.area) || (b.provider && !same(b.provider, u._id))) return bad(res, 'This job is not for you', 403);
      setProvider = true;
    } else if (!same(b.provider, u._id)) return bad(res, 'This job is not yours', 403);
  } else return bad(res, 'Admins cannot change booking status', 403);

  
  const nb = await Booking.findOneAndUpdate({ _id: b._id, status: b.status }, { status, ...(setProvider && { provider: u._id }) }, { new: true });
  if (!nb) return bad(res, 'Booking was just updated by someone else, refresh', 409);
  await StatusLog.create({ booking: nb._id, status, by: u._id });
  if (status === 'Cancelled') await Availability.updateOne({ booking: nb._id }, { booked: false, booking: null });   // free the slot again
  const full = await Booking.findById(nb._id).populate('customer provider', 'name');
  const other = u.role === 'customer' ? nb.provider : nb.customer;
  if (other) await notify(other, `Booking ${nb.tracking} is now: ${status}`, nb._id);
  [nb.customer, nb.provider].filter(Boolean).forEach((id) => emit('user:' + id, 'booking:update', full));
  res.json(full);
}));

r.post('/wallet/topup', auth, role('customer'), wrap(async (req, res) => {
  const amount = Number(req.body.amount);
  if (!(amount > 0 && amount <= 50000)) return bad(res, 'Amount must be 1 to 50000');
  const u = await User.findByIdAndUpdate(req.user._id, { $inc: { wallet: amount } }, { new: true });
  res.json({ wallet: u.wallet });
}));
r.post('/bookings/:id/pay', auth, role('customer'), wrap(async (req, res) => {
  const key = req.get('Idempotency-Key');
  if (!key) return bad(res, 'Idempotency-Key header required');
  const b = await Booking.findById(req.params.id);
  if (!b || !same(b.customer, req.user._id)) return bad(res, 'Booking not found', 404);
  const old = await Payment.findOne({ booking: b._id });
  if (old) return res.json({ payment: old, replayed: true });     // retry => same receipt, no second charge
  if (b.status === 'Cancelled') return bad(res, 'Booking is cancelled');
  let p;
  try { p = await Payment.create({ booking: b._id, user: req.user._id, key, amount: b.price }); }
  catch (e) { if (e.code === 11000) return res.json({ payment: await Payment.findOne({ booking: b._id }), replayed: true }); throw e; }

  const paid = await User.findOneAndUpdate({ _id: req.user._id, wallet: { $gte: b.price } }, { $inc: { wallet: -b.price } }, { new: true });
  if (!paid) { await Payment.deleteOne({ _id: p._id }); return bad(res, 'Not enough wallet balance', 402); }
  await Booking.updateOne({ _id: b._id }, { paid: true });
  if (b.provider) await notify(b.provider, `Booking ${b.tracking} has been paid`, b._id);
  res.status(201).json({ payment: p, replayed: false });
}));

r.post('/bookings/:id/review', auth, role('customer'), wrap(async (req, res) => {
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return bad(res, 'Rating must be 1 to 5');
  const b = await Booking.findById(req.params.id);
  if (!b || !same(b.customer, req.user._id)) return bad(res, 'Booking not found', 404);
  if (b.status !== 'Completed' || !b.provider) return bad(res, 'Only completed bookings can be reviewed');
  let rv;
  try { rv = await Review.create({ booking: b._id, provider: b.provider, customer: req.user._id, rating, comment: String(req.body.comment || '').slice(0, 300) }); }
  catch (e) { if (e.code === 11000) return bad(res, 'Already reviewed', 409); throw e; }
  
  await User.updateOne({ _id: b.provider }, [{ $set: {
    rating: { $round: [{ $divide: [{ $add: [{ $multiply: ['$rating', '$reviewCount'] }, rating] }, { $add: ['$reviewCount', 1] }] }, 2] },
    reviewCount: { $add: ['$reviewCount', 1] } } }]);
  await Booking.updateOne({ _id: b._id }, { reviewed: true });
  await notify(b.provider, `New ${rating}-star review on ${b.tracking}`, b._id);
  res.status(201).json(rv);
}));

r.get('/track/:tracking', wrap(async (req, res) => {
  const b = await Booking.findOne({ tracking: req.params.tracking }).populate('provider', 'name rating');
  if (!b) return bad(res, 'Tracking number not found', 404);
  res.json({ tracking: b.tracking, serviceName: b.serviceName, area: b.area, status: b.status, scheduledFor: b.scheduledFor, providerName: b.provider?.name || null, providerRating: b.provider?.rating || 0 });
}));
 r.get('/track/:tracking/qr', wrap(async (req, res) => {
  const b = await Booking.findOne({ tracking: req.params.tracking }).select('tracking');
  if (!b) return bad(res, 'Tracking number not found', 404);
  const base = process.env.CLIENT_URL || 'http://127.0.0.1:5173';
  const qr = await QRCode.toDataURL(`${base}/track/${encodeURIComponent(b.tracking)}`, { width: 240, margin: 1 });
  res.json({ qr });
}));

r.get('/notifications', auth, wrap(async (req, res) => {
  const items = await Notification.find({ user: req.user._id }).sort('-createdAt').limit(30);
  res.json({ items, unread: await Notification.countDocuments({ user: req.user._id, read: false }) });
}));
r.patch('/notifications/read', auth, wrap(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ ok: true });
}));
r.patch('/notifications/:id/read', auth, wrap(async (req, res) => {
  await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { read: true });
  res.json({ ok: true });
}));


r.get('/admin/users', auth, role('admin'), wrap(async (req, res) => {
  const roleFilter = req.query.role && req.query.role !== 'all' ? { role: req.query.role } : {};
  const q = String(req.query.q || '').trim();
  const filter = { ...roleFilter, ...(q ? { $or: [{ name: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { email: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }] } : {}) };
  const users = await User.find(filter).sort('-createdAt').limit(200).select('-password');
  res.json(users);
}));
 r.post('/admin/messages', auth, role('admin'), wrap(async (req, res) => {
  const text = String(req.body.text || '').trim();
  if (!text) return bad(res, 'Message is required');
  if (text.length > 500) return bad(res, 'Message must be 500 characters or less');
  const targets = req.body.userId ? [req.body.userId] : await User.find({ role: req.body.role === 'all' ? { $in: ['customer', 'provider'] } : req.body.role }).select('_id');
  if (!targets.length) return bad(res, 'No recipients found', 404);
  const ids = targets.map((u) => u._id || u);
  const created = [];
  for (const id of ids) created.push(await notify(id, `Admin message: ${text}`));
  res.status(201).json({ sent: created.length, message: text });
}));
 r.get('/admin/export/bookings.csv', auth, role('admin'), wrap(async (req, res) => {
  const rows = await Booking.find().sort('-createdAt').limit(1000).populate('customer provider', 'name');
  const esc = (value) => '"' + String(value ?? '').replaceAll('"', '""') + '"';
  const header = ['Tracking', 'Service', 'Category', 'Area', 'Status', 'Customer', 'Provider', 'Price', 'Paid', 'Scheduled'];
  const lines = [header.map(esc).join(','), ...rows.map((b) => [b.tracking, b.serviceName, b.category, b.area, b.status, b.customer?.name, b.provider?.name, b.price, b.paid, b.scheduledFor?.toISOString?.() || ''].map(esc).join(','))];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="sahulat-bookings.csv"');
  res.send('\ufeff' + lines.join('\r\n'));
}));
r.get('/admin/stats', auth, role('admin'), wrap(async (req, res) => {
  const g = (f) => Booking.aggregate([{ $group: { _id: '$' + f, count: { $sum: 1 } } }, { $sort: { count: -1 } }]);
  const [byStatus, byCategory, byArea, byMethod, rev, flagged] = await Promise.all([g('status'), g('category'), g('area'),
    Payment.aggregate([{ $group: { _id: '$method', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Payment.aggregate([{ $match: { flagged: false } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]),   // fraud-flagged payments are excluded from revenue
    Payment.countDocuments({ flagged: true })]);
  res.json({ byStatus, byCategory, byArea, byMethod, flagged, revenue: rev[0]?.total || 0, payments: rev[0]?.count || 0 });
}));

export default r;
