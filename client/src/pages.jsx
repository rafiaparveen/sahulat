import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { ArrowLeft, ArrowRight, BarChart3, BellRing, Bot, BriefcaseBusiness, CheckCircle2, ChevronRight, Clock3, CreditCard, Download, Headphones, HeartPulse, HelpCircle, LayoutDashboard, LogOut, MailPlus, MapPin, MessageCircle, Pencil, QrCode, Search, ShieldCheck, Sparkles, Star, UploadCloud, UserRound, Users, WalletCards, Wrench, X } from 'lucide-react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api, API, errMsg } from './api';
import { useAuth } from './auth';

const card = 'rounded bg-white p-4 shadow mb-4';
const inp = 'w-full rounded border p-2 text-sm';
const btn = 'rounded bg-emerald-600 px-3 py-1.5 text-sm text-white hover:bg-emerald-700 disabled:opacity-50';
const COLORS = { Requested: 'bg-yellow-100', Accepted: 'bg-blue-100', 'On the way': 'bg-indigo-100', 'In Progress': 'bg-orange-100', Completed: 'bg-green-200', Cancelled: 'bg-red-100' };
const Badge = ({ s }) => <span className={`rounded px-2 py-0.5 text-xs ${COLORS[s]}`}>{s}</span>;
const NEXT = { Requested: 'Accepted', Accepted: 'On the way', 'On the way': 'In Progress', 'In Progress': 'Completed' };

function useLive(socket, events, fn) {
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => {
    if (!socket) return;
    const h = (...a) => ref.current(...a);
    events.forEach((e) => socket.on(e, h));
    return () => events.forEach((e) => socket.off(e, h));
  }, [socket]); // eslint-disable-line
}
export function Landing() {
  const { user } = useAuth();
  const [meta, setMeta] = useState({ services: [], areas: [] });
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState(false);
  useEffect(() => {
    setMetaLoading(true); setMetaError(false);
    api.get('/meta').then((r) => setMeta(r.data)).catch(() => setMetaError(true)).finally(() => setMetaLoading(false));
  }, []);
  const featured = meta.services.slice(0, 6);
  const icons = [Wrench, HeartPulse, CreditCard, Users, ShieldCheck, Sparkles];
  return (
    <div className="landing-page">
      <section className="landing-hero">
        <div className="hero-content">
          <span className="hero-eyebrow"><Sparkles size={14} /> Karachi's everyday service network</span>
          <h1><span className="hero-green-word">Everyday</span> help,<br /><em>when you need it.</em></h1>
          <p>Book trusted home, health and education services. Track progress live, pay securely and stay in control from one simple app.</p>
          <div className="hero-actions"><Link className="hero-primary" to={user ? '/dashboard' : '/login'}>Book a service <ArrowRight size={18} /></Link><Link className="hero-secondary" to="/about">Explore Sahulat</Link></div>
          <div className="hero-proof"><span><b>17</b> services</span><span><b>180</b> providers</span><span><b>8073</b> bookings</span></div>
        </div>
        <div className="hero-visual" aria-label="Sahulat service overview">
          <img className="hero-feature-photo" src="https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=85" alt="Professional providing household service" />
          <div className="hero-grid-line" />
          <div className="hero-provider-card"><span className="provider-avatar"><Wrench size={24} /></span><div><small>Popular today</small><b>Verified professionals</b></div><span className="verified-mark"><ShieldCheck size={17} /></span></div>
          <div className="hero-service-card"><span><Wrench size={22} /></span><div><small>Home service</small><b>Plumber</b></div><strong>Rs 700+</strong></div>
          <div className="hero-booking-card"><span className="live-dot" /><small>Booking live</small><b>SH-2026-0001</b><div className="booking-progress"><i /><i /><i /><i /></div></div>
          <div className="hero-float-health"><HeartPulse size={18} /> Health</div>
          <div className="hero-float-pay"><CreditCard size={18} /> Bills</div>
        </div>
      </section>
      <section className="landing-services">
        <div className="landing-section-head"><div><span>Services</span><h2>What can we help you with?</h2></div><Link to={user ? '/dashboard' : '/login'}>View all services <ArrowRight size={16} /></Link></div>
        {metaLoading && <div className="landing-data-state">Loading services from MongoDB...</div>}
        {metaError && <div className="landing-data-state error">Service data could not be loaded. Please refresh.</div>}
        <div className="service-tile-grid">{featured.map((service, index) => { const Icon = icons[index % icons.length]; return <Link className="service-tile" to={user ? '/dashboard' : '/login'} key={service.sid}><span className="service-icon"><Icon size={21} /></span><div><small>{service.category}</small><h3>{service.name}</h3><p>Rs {service.min.toLocaleString()}-{service.max.toLocaleString()}</p></div><ChevronRight size={17} /></Link>; })}</div>
        {meta.areas.length > 0 && <div className="area-strip"><b>Available across Karachi</b><div>{meta.areas.slice(0, 8).map((area) => <span key={area}>{area}</span>)}</div></div>}
      </section>
      <section className="landing-steps">
        <div className="landing-section-head"><div><span>Simple process</span><h2>From request to resolution</h2></div></div>
        <div className="step-grid"><article><span>01</span><h3>Choose a service</h3><p>Select a service, area and preferred date.</p></article><article><span>02</span><h3>Track live</h3><p>Follow provider acceptance and status updates.</p></article><article><span>03</span><h3>Pay securely</h3><p>Use your Sahulat wallet and receive a receipt.</p></article></div>
      </section>
    </div>
  );
}

export function AuthPage({ mode }) {
  const { login, user } = useAuth();
  const nav = useNavigate();
  const { register, handleSubmit, watch } = useForm({ defaultValues: { role: 'customer' } });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const demoMode = import.meta.env.VITE_DEMO_MODE === 'true';
  const demoUrl = import.meta.env.VITE_DEMO_URL;
  const demoRole = new URLSearchParams(window.location.search).get('demo');
  const submit = (d) => {
    setBusy(true); setErr('');
    api.post('/auth/' + mode, d).then((r) => { login(r.data.token, r.data.user); nav('/dashboard'); }).catch((e) => setErr(errMsg(e))).finally(() => setBusy(false));
  };
  const demoLogin = (role) => {
    if (!demoMode && !demoUrl) return;
    if (!demoMode) {
      window.location.assign(`${demoUrl.replace(/\/$/, '')}/login?demo=${role}`);
      return;
    }
    setBusy(true); setErr('');
    api.post('/auth/demo', { role }).then((r) => { login(r.data.token, r.data.user); nav('/dashboard'); }).catch((e) => setErr(errMsg(e))).finally(() => setBusy(false));
  };
  useEffect(() => {
    if (mode !== 'login' || !demoMode || !['customer', 'provider', 'admin'].includes(demoRole)) return;
    setBusy(true); setErr('');
    api.post('/auth/demo', { role: demoRole }).then((r) => { login(r.data.token, r.data.user); nav('/dashboard'); }).catch((e) => setErr(errMsg(e))).finally(() => setBusy(false));
  }, [demoMode, demoRole, mode]);
  if (user) return <Navigate to="/dashboard" />;
  return (
    <div className="auth-page">
      <section className="auth-story">
        <div>
          <span className="eyebrow"><Sparkles size={15} /> Pakistan's everyday service network</span>
          <h1>{mode === 'login' ? 'Good service starts with a simple booking.' : 'Get everyday help, without the back-and-forth.'}</h1>
          <p>Book trusted providers, track every step and pay securely from one simple Sahulat wallet.</p>
        </div>
        <div className="auth-trust-row">
          <span><ShieldCheck size={18} /><b>Verified providers</b></span>
          <span><WalletCards size={18} /><b>Secure wallet</b></span>
          <span><CheckCircle2 size={18} /><b>Live tracking</b></span>
        </div>
      </section>
      <section className="auth-card-wrap">
        <form onSubmit={handleSubmit(submit)} className="auth-card">
          <div className="auth-heading"><span>{mode === 'login' ? 'Welcome back' : 'Create your account'}</span><h2>{mode === 'login' ? 'Log in to Sahulat' : 'Join Sahulat'}</h2></div>
          {mode === 'register' && <label>Full name<input className="auth-input" placeholder="Enter your name" {...register('name', { required: true })} /></label>}
          <label>Email address<input className="auth-input" type="email" placeholder="you@example.com" {...register('email', { required: true })} /></label>
          <label>Password<input className="auth-input" type="password" placeholder="Minimum 6 characters" {...register('password', { required: true, minLength: 6 })} /></label>
          {mode === 'register' && (
            <>
              <label>I am joining as<select className="auth-input" {...register('role')}><option value="customer">Customer</option><option value="provider">Provider</option><option value="admin">Admin</option></select></label>
              {watch('role') === 'admin' && <label>Admin invite code<input className="auth-input" placeholder="Enter your invite code" {...register('inviteCode', { required: true })} /></label>}
            </>
          )}
          {err && <p className="auth-error">{err}</p>}
          <button className="auth-submit" disabled={busy}>{busy ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Create account'}<ArrowRight size={18} /></button>
          {mode === 'login' && (demoMode || demoUrl) && <div className="demo-login-row"><span>Quick demo login</span><button type="button" onClick={() => demoLogin('customer')} disabled={busy}>Customer</button><button type="button" onClick={() => demoLogin('provider')} disabled={busy}>Provider</button><button type="button" onClick={() => demoLogin('admin')} disabled={busy}>Admin</button></div>}
          <p className="auth-switch">{mode === 'login' ? 'New to Sahulat?' : 'Already have an account?'} <Link to={mode === 'login' ? '/register' : '/login'}>{mode === 'login' ? 'Create account' : 'Log in'}</Link></p>
        </form>
      </section>
    </div>
  );
}

export function Profile() {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState({ name: user?.name || '', phone: user?.phone || '', language: user?.language || 'English', area: user?.area || '' });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const save = async (event) => {
    event.preventDefault(); setSaving(true); setMessage('');
    try { await updateProfile(form); setMessage('Profile updated successfully.'); }
    catch (error) { setMessage(errMsg(error)); }
    finally { setSaving(false); }
  };
  return (
    <div className="dashboard-page profile-page">
      <header className="profile-page-header"><div><span className="eyebrow">Account settings</span><h1>Your profile</h1><p>Keep your contact details and preferred language current.</p></div></header>
      <div className="profile-layout">
        <aside className="profile-summary-card"><span className="profile-large-avatar">{user?.name?.charAt(0).toUpperCase()}</span><h2>{user?.name}</h2><p>{user?.email}</p><span className="profile-role">{user?.role}</span></aside>
        <form className="profile-edit-card" onSubmit={save}>
          <div className="profile-form-heading"><span><Pencil size={18} /></span><div><h2>Personal information</h2><p>Changes apply across your Sahulat account.</p></div></div>
          <div className="profile-form-grid">
            <label>Full name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
            <label>Phone number<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="03XX XXXXXXX" /></label>
            <label>Preferred language<select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}><option>English</option><option>Urdu</option><option>Roman Urdu</option></select></label>
            <label>Area<input value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="Gulshan-e-Iqbal" /></label>
          </div>
          {message && <p className={`profile-message ${message.includes('successfully') ? 'success' : 'error'}`}>{message}</p>}
          <button className="profile-save" disabled={saving}>{saving ? 'Saving...' : 'Save changes'}<ArrowRight size={17} /></button>
        </form>
      </div>
    </div>
  );
}

export function Home() {
  const { user } = useAuth();
  return user.role === 'admin' ? <Admin /> : user.role === 'provider' ? <ProviderPage /> : <Customer />;
}

const stars = (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
function useMeta() {
  const [m, setM] = useState({ services: [], areas: [] });
  useEffect(() => { api.get('/meta').then((r) => setM(r.data)); }, []);
  return m;
}

function ReviewForm({ b, done }) {
  const [rating, setRating] = useState(5); const [comment, setComment] = useState(''); const [err, setErr] = useState('');
  const send = () => api.post(`/bookings/${b._id}/review`, { rating, comment }).then(done).catch((e) => setErr(errMsg(e)));
  return (
    <span className="flex items-center gap-1 text-xs">
      <select className="rounded border p-1" value={rating} onChange={(e) => setRating(+e.target.value)}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}</select>
      <input className="rounded border p-1" placeholder="Comment" value={comment} onChange={(e) => setComment(e.target.value)} />
      <button className={btn} onClick={send}>Review</button><span className="text-red-600">{err}</span>
    </span>
  );
}

function Customer() {
  const { socket, refresh } = useAuth();
  const meta = useMeta();
  const [provs, setProvs] = useState([]); const [slots, setSlots] = useState([]); const [list, setList] = useState([]); const [msg, setMsg] = useState('');
  const keys = useRef({});                                        // one idempotency key per booking, reused on retry
  const { register, handleSubmit, reset, watch } = useForm();
  const [sid, area, pid] = watch(['serviceId', 'area', 'providerId']);
  const load = useCallback(() => api.get('/bookings').then((r) => setList(r.data)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!sid) return setProvs([]); api.get('/providers', { params: { serviceId: sid, area } }).then((r) => setProvs(r.data)); }, [sid, area]);
  useEffect(() => { setSlots([]); if (pid) api.get(`/providers/${pid}/slots`).then((r) => setSlots(r.data)); }, [pid]);
  useLive(socket, ['booking:update'], () => { load(); refresh(); });
  const run = (p, ok) => p.then(() => { setMsg(ok || ''); load(); refresh(); }).catch((e) => setMsg(errMsg(e)));
  const pay = (b) => { keys.current[b._id] ??= crypto.randomUUID(); run(api.post(`/bookings/${b._id}/pay`, {}, { headers: { 'Idempotency-Key': keys.current[b._id] } }), 'Payment successful'); };
  const create = (d) => {
    const [date, slot] = d.providerId && d.slot ? d.slot.split('|') : [d.date, undefined];
    return run(api.post('/bookings', { serviceId: d.serviceId, area: d.area, address: d.address, providerId: d.providerId || undefined, date, slot }).then(() => reset()), 'Booking created');
  };
  return (
    <div className="dashboard-page customer-page">
      <header className="page-heading customer-page-heading"><div><span className="eyebrow">Customer workspace</span><h1>Book trusted help for your day.</h1></div><img src="https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=700&q=85" alt="Professional Sahulat service" /><div className="service-count"><b>{meta.services.length}</b><span>services available</span></div></header>
      <section className="section-heading"><div><span>New booking</span><h2>What do you need help with?</h2></div></section>
      <form onSubmit={handleSubmit(create)} className={card + ' booking-form grid gap-2 md:grid-cols-3'}>
        <select className={inp} {...register('serviceId', { required: true })}><option value="">Service</option>{meta.services.map((s) => <option key={s.sid} value={s.sid}>{s.category} · {s.name} (Rs {s.min}–{s.max})</option>)}</select>
        <select className={inp} {...register('area', { required: true })}><option value="">Area</option>{meta.areas.map((a) => <option key={a}>{a}</option>)}</select>
        <input className={inp} placeholder="Address" {...register('address', { required: true })} />
        <select className={inp} {...register('providerId')}><option value="">Any provider (first to accept)</option>{provs.map((p) => <option key={p._id} value={p._id}>{p.name} · {stars(p.rating)} {p.rating} ({p.reviewCount}) ✔ Verified</option>)}</select>
        {pid
          ? <select className={inp} {...register('slot', { required: true })}><option value="">{slots.length ? 'Pick a free slot' : 'No free slots'}</option>{slots.map((s) => <option key={s._id} value={`${s.date}|${s.slot}`}>{s.date} at {s.slot}</option>)}</select>
          : <input className={inp} type="date" {...register('date', { required: true })} />}
        <button className={btn}>Book</button>
      </form>
      <div className={card + ' wallet-strip flex items-center gap-2'}>
        <button className={btn} onClick={() => run(api.post('/wallet/topup', { amount: 1000 }), 'Added Rs 1000')}>+ Add Rs 1000 to wallet</button>
        <span className="text-sm text-emerald-800">{msg}</span>
      </div>
      <section className="section-heading booking-section-heading"><div><span>Live status</span><h2>Your bookings</h2></div></section>
      {list.map((b) => (
        <div key={b._id} className={card + ' flex flex-wrap items-center justify-between gap-2'}>
          <div><b>{b.tracking}</b> · {b.serviceName} · {b.area} · {day(b.scheduledFor)} {b.slot || ''} · Rs {b.price}<br /><span className="text-xs">Provider: {b.provider ? b.provider.name + ' ✔' : 'waiting for someone to accept'}</span></div>
          <div className="flex flex-wrap items-center gap-2"><Badge s={b.status} />
            {!b.paid && b.status !== 'Cancelled' && <button className={btn} onClick={() => pay(b)}>Pay</button>}
            {b.paid && <Link className="text-sm underline" to={`/receipt/${b._id}`}>Receipt</Link>}
            {b.status === 'Completed' && !b.reviewed && b.provider && <ReviewForm b={b} done={load} />}
            {['Requested', 'Accepted'].includes(b.status) && <button className="text-sm text-red-600 underline" onClick={() => run(api.patch(`/bookings/${b._id}/status`, { status: 'Cancelled' }))}>Cancel</button>}
          </div>
        </div>
      ))}
      {list.length === 0 && <div className="empty-state"><CheckCircle2 /><h3>No bookings yet</h3><p>Choose a service above to make your first booking.</p></div>}
    </div>
  );
}

function ProviderPage() {
  const { user, socket, refresh } = useAuth();
  const meta = useMeta();
  const [list, setList] = useState([]); const [msg, setMsg] = useState('');
  const { register, handleSubmit } = useForm();
  const verified = user.providerStatus === 'verified';
  const load = useCallback(() => verified && api.get('/bookings').then((r) => setList(r.data)), [verified]);
  useEffect(() => { load(); }, [load]);
  useLive(socket, ['booking:update', 'job:new'], load);
  useLive(socket, ['notification'], refresh);                    // picks up verification result instantly
  const apply = (d) => {
    const fd = new FormData(); fd.append('serviceId', d.serviceId); fd.append('areas', d.areas);
    [...d.docs].forEach((f) => fd.append('docs', f));
    api.post('/providers/apply', fd).then(refresh).catch((e) => setMsg(errMsg(e)));
  };
  if (user.providerStatus === 'pending') return (
    <div className="dashboard-page provider-page">
      <section className="provider-state-card">
        <span className="provider-state-icon pending"><Clock3 size={28} /></span>
        <div><span className="eyebrow">Application in progress</span><h1>Documents under review</h1><p>Your provider application is with the Sahulat admin team. You will receive a notification as soon as a decision is made.</p></div>
        <div className="review-progress"><span className="done">Submitted</span><i /><span className="active">Admin review</span><i /><span>Go live</span></div>
      </section>
    </div>
  );
  if (!verified) return (
    <div className="dashboard-page provider-page">
      <header className="provider-form-header"><div><span className="eyebrow">Become a provider</span><h1>Start receiving service jobs.</h1><p>Submit your service and identity documents for admin verification.</p></div></header>
      {user.providerStatus === 'rejected' && <div className="provider-rejected"><ShieldCheck size={18} /><span><b>Previous application rejected</b><small>Update your details and submit the required documents again.</small></span></div>}
      <form onSubmit={handleSubmit(apply)} className="provider-application-card">
        <section><div className="provider-form-step"><span>1</span><div><b>Service details</b><small>Tell customers what you provide.</small></div></div>
          <label>Primary service<select className="provider-field" {...register('serviceId', { required: true })}><option value="">Choose a service</option>{meta.services.map((s) => <option key={s.sid} value={s.sid}>{s.category} · {s.name}</option>)}</select></label>
          <label>Areas you serve<input className="provider-field" placeholder="DHA, Clifton, Gulshan" {...register('areas', { required: true })} /></label>
        </section>
        <section><div className="provider-form-step"><span>2</span><div><b>Verification documents</b><small>Upload clear CNIC, certificate or portfolio files.</small></div></div>
          <label className="provider-upload"><UploadCloud size={24} /><b>Choose document files</b><small>Images or PDF, multiple files accepted</small><input type="file" multiple accept="image/*,application/pdf" {...register('docs', { required: true })} /></label>
        </section>
        {msg && <p className="provider-error">{msg}</p>}<button className="provider-submit">Submit for verification <ArrowRight size={18} /></button>
      </form>
    </div>
  );
  const step = (b, status) => api.patch(`/bookings/${b._id}/status`, { status }).then(load).catch((e) => setMsg(errMsg(e)));
  const activeCount = list.filter((b) => !['Completed', 'Cancelled'].includes(b.status)).length;
  const completedCount = list.filter((b) => b.status === 'Completed').length;
  const requestedCount = list.filter((b) => b.status === 'Requested').length;
  return (
    <div className="dashboard-page provider-page">
      <header className="provider-work-header"><div><span className="eyebrow">Provider workspace</span><h1>Good to see you, {user.name.split(' ')[0]}.</h1><p>Manage jobs and keep customers updated in real time.</p></div><img className="provider-work-photo" src="https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=700&q=85" alt="Verified Sahulat provider at work" /><span className="verified-pill"><ShieldCheck size={16} /> Verified provider</span></header>
      <section className="provider-profile-strip"><div className="provider-profile-icon"><BriefcaseBusiness size={24} /></div><div className="provider-profile-name"><small>{meta.services.find((s) => s.sid === user.serviceId)?.name || 'Sahulat provider'}</small><b>{user.name}</b></div><div className="provider-profile-area"><MapPin size={16} /><span>{user.areas.join(', ') || 'No areas set'}</span></div><div className="provider-profile-rating"><Star size={16} /><b>{Number(user.rating || 0).toFixed(1)}</b><span>{user.reviewCount || 0} reviews</span></div></section>
      <section className="provider-stat-grid"><article><span className="stat-icon active"><BriefcaseBusiness size={18} /></span><div><b>{activeCount}</b><small>Active jobs</small></div></article><article><span className="stat-icon"><Clock3 size={18} /></span><div><b>{requestedCount}</b><small>New requests</small></div></article><article><span className="stat-icon completed"><CheckCircle2 size={18} /></span><div><b>{completedCount}</b><small>Completed</small></div></article></section>
      {msg && <p className="provider-error compact">{msg}</p>}
      <section className="provider-jobs-section"><div className="provider-section-heading"><div><span>Live work</span><h2>Assigned jobs</h2></div><small><i /> Updates automatically</small></div>
        {list.length === 0 && <div className="provider-empty"><span><BriefcaseBusiness size={26} /></span><h3>No jobs assigned yet</h3><p>New matching requests will appear here live.</p></div>}
        <div className="provider-job-list">{list.map((b) => (
          <article key={b._id} className="provider-job-card">
            <div className="provider-job-main"><span className="provider-job-icon"><Wrench size={20} /></span><div><small>{b.tracking}</small><h3>{b.serviceName}</h3><p><MapPin size={14} /> {b.area} · {day(b.scheduledFor)} {b.slot || ''}</p></div></div>
            <div className="provider-job-meta"><span><small>Customer</small><b>{b.customer?.name || 'Customer'}</b></span><span><small>Payment</small><b className={b.paid ? 'payment-paid' : ''}>{b.paid ? 'Paid' : 'Unpaid'}</b></span></div>
            <div className="provider-job-actions"><Badge s={b.status} />{NEXT[b.status] && <button className="provider-action" onClick={() => step(b, NEXT[b.status])}>{b.status === 'Requested' ? 'Accept job' : 'Mark ' + NEXT[b.status]}<ArrowRight size={16} /></button>}</div>
          </article>
        ))}</div>
      </section>
    </div>
  );
}

const STATUS = Object.keys(COLORS);
function Admin() {
  const { socket, logout, unread } = useAuth();
  const meta = useMeta();
  const [pending, setPending] = useState([]); const [decisions, setDecisions] = useState([]); const [stats, setStats] = useState(null); const [list, setList] = useState([]); const [users, setUsers] = useState([]); const [activeView, setActiveView] = useState('Overview');
  const [f, setF] = useState({ q: '', status: '', category: '', area: '' });
  const [actionId, setActionId] = useState(''); const [actionError, setActionError] = useState(''); const [actionMessage, setActionMessage] = useState('');
  const [recipient, setRecipient] = useState('all'); const [messageText, setMessageText] = useState(''); const [userSearch, setUserSearch] = useState('');
  const load = useCallback(() => {
    api.get('/admin/providers').then((r) => setPending(r.data));
    api.get('/admin/users', { params: { role: 'provider' } }).then((r) => setDecisions(r.data.filter((u) => u.providerDecisionAt && u.providerStatus !== 'pending')));
    api.get('/admin/stats').then((r) => setStats(r.data));
    api.get('/admin/users', { params: { q: userSearch } }).then((r) => setUsers(r.data));
    api.get('/bookings', { params: f }).then((r) => setList(r.data));
  }, [f, userSearch]);
  useEffect(() => { load(); }, [load]);
  useLive(socket, ['notification'], load);
  const decide = async (id, status) => {
    setActionId(id); setActionError(''); setActionMessage('');
    try { await api.patch('/admin/providers/' + id, { status }); await load(); setActionMessage(status === 'verified' ? 'Provider verified successfully.' : 'Provider application rejected.'); }
    catch (e) { setActionError(errMsg(e)); }
    finally { setActionId(''); }
  };
  const Group = ({ t, rows }) => {
    const max = Math.max(...(rows || []).map((x) => x.count), 1);
    return (
      <div className="admin-chart-card"><div className="admin-chart-heading"><b>{t}</b><span>{rows?.length || 0} categories</span></div><div className="admin-chart-bars">{rows?.slice(0, 7).map((x) => (
        <div className="admin-chart-row" key={x._id}><div><span>{x._id || 'Other'}</span><b>{x.count}</b></div><i><span style={{ width: `${Math.max(8, (x.count / max) * 100)}%` }} /></i></div>
      ))}</div></div>
    );
  };
  const sendMessage = async (event) => {
    event.preventDefault(); setActionError(''); setActionMessage('');
    try {
      const body = recipient === 'all' || recipient === 'customer' || recipient === 'provider' ? { role: recipient, text: messageText } : { userId: recipient, text: messageText };
      const r = await api.post('/admin/messages', body);
      setActionMessage(`Message sent successfully to ${r.data.sent} recipient${r.data.sent === 1 ? '' : 's'}.`); setMessageText('');
    } catch (e) { setActionError(errMsg(e)); }
  };
  const exportCsv = async () => {
    const r = await api.get('/admin/export/bookings.csv', { responseType: 'blob' });
    const url = URL.createObjectURL(r.data); const a = document.createElement('a'); a.href = url; a.download = 'sahulat-bookings.csv'; a.click(); URL.revokeObjectURL(url);
  };
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar"><Link to="/dashboard" className="admin-brand"><img src="/sahulat-purple-logo.png" alt="Sahulat - One App Every Service" /></Link><Link to="/" className="admin-back-link"><ArrowLeft size={16} />Back to site</Link><nav>{[['Overview',LayoutDashboard],['Jobs',BriefcaseBusiness],['Providers',ShieldCheck],['People',Users],['Messages',MailPlus],['Reports',BarChart3]].map(([name,Icon]) => <button key={name} className={activeView === name ? 'active' : ''} onClick={() => setActiveView(name)}><Icon size={17} />{name}</button>)}</nav><div className="admin-sidebar-actions"><span className="admin-notification"><BellRing size={16} />{unread > 0 && <b>{unread}</b>}</span><Link to="/profile"><Pencil size={16} />Profile</Link><button onClick={logout}><LogOut size={16} />Logout</button></div></aside>
      <main className="admin-content">
      <header className="admin-page-heading"><div><span>Admin workspace</span><h1>{activeView === 'Overview' ? 'Marketplace overview' : activeView === 'Jobs' ? 'Job operations' : activeView === 'Providers' ? 'Provider verification' : activeView === 'People' ? 'Customers & providers' : activeView === 'Messages' ? 'Admin messages' : 'Marketplace reports'}</h1></div><button className="admin-export" onClick={exportCsv}><Download size={16} /> Export CSV</button></header>
      <div className="admin-image-strip"><img src="https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1100&q=85" alt="Sahulat marketplace operations" /><div><span>Live marketplace</span><b>{list.length} recent bookings</b></div></div>
      {(activeView === 'Overview' || activeView === 'Reports') && stats && (
        <div className="admin-kpi-grid">
          <div className="admin-revenue-card"><span>Revenue</span><b>Rs {stats.revenue.toLocaleString()}</b><small>{stats.payments} payments · {stats.flagged} fraud-flagged excluded</small></div>
          <Group t="By status" rows={stats.byStatus} /><Group t="By category" rows={stats.byCategory} /><Group t="By area" rows={stats.byArea} /><Group t="Payment methods" rows={stats.byMethod} />
        </div>
      )}
      {activeView === 'Providers' && <section className="admin-decisions"><div className="admin-section-heading"><div><span>Audit trail</span><h2>Verification decisions</h2></div><b>{decisions.length} decisions</b></div>{decisions.length === 0 ? <div className="admin-empty"><Clock3 size={24} /><h3>No decisions yet</h3><p>Verified or rejected applications appear here.</p></div> : <div className="admin-decision-list">{decisions.map((p) => <article key={p._id} className="admin-decision-card"><span className={`decision-mark ${p.providerStatus}`} >{p.providerStatus === 'verified' ? <CheckCircle2 size={17} /> : <X size={17} />}</span><div><small>{p.providerStatus === 'verified' ? 'Accepted' : 'Rejected'} by admin</small><h3>{p.name}</h3><p>{meta.services.find((s) => s.sid === p.serviceId)?.name || p.serviceId} · {(p.areas || []).join(', ')}</p></div><time>{p.providerDecisionAt ? new Date(p.providerDecisionAt).toLocaleString() : 'Decision recorded'}</time></article>)}</div>}</section>}
      {(activeView === 'Overview' || activeView === 'People') && activeView === 'People' && <section className="admin-people"><div className="admin-section-heading"><div><span>Account directory</span><h2>Customers & providers</h2></div><div className="admin-user-search"><Search size={16} /><input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search name or email" /></div></div>
        <div className="admin-user-list">{users.map((u) => <article key={u._id} className="admin-user-card"><span className="admin-provider-avatar">{u.name?.charAt(0).toUpperCase()}</span><div><small>{u.role}</small><h3>{u.name}</h3><p>{u.email}</p></div><span className={`admin-user-status ${u.providerStatus === 'verified' ? 'verified' : ''}`}>{u.role === 'provider' ? u.providerStatus : 'Active'}</span><button onClick={() => { setRecipient(u._id); setActiveView('Messages'); }}><MailPlus size={15} />Message</button></article>)}</div>
      </section>}

      {(activeView === 'Overview' || activeView === 'Providers') && <section className="admin-applications"><div className="admin-section-heading"><div><span>Verification queue</span><h2>Provider applications</h2></div><b>{pending.length} pending</b></div>
        {actionMessage && <p className="admin-action-message success">{actionMessage}</p>}{actionError && <p className="admin-action-message error">{actionError}</p>}
        {pending.length === 0 && <div className="admin-empty"><CheckCircle2 size={24} /><h3>No applications pending</h3><p>New provider requests will appear here live.</p></div>}
        {pending.map((p) => (
          <article key={p._id} className="admin-provider-card">
            <div className="admin-provider-avatar">{p.name?.charAt(0).toUpperCase()}</div>
            <div className="admin-provider-info"><small>Provider application · {p.createdAt ? new Date(p.createdAt).toLocaleString() : 'Recent application'}</small><h3>{p.name}</h3><p><BriefcaseBusiness size={14} /> {meta.services.find((s) => s.sid === p.serviceId)?.name || p.serviceId || 'Service not set'} · <MapPin size={14} /> {(p.areas || []).join(', ') || 'No area set'}</p></div>
            <div className="admin-provider-docs">{(p.docs || []).map((d, i) => <a key={d} href={API + d} target="_blank" rel="noreferrer"><UploadCloud size={14} /> Document {i + 1}</a>)}</div>
            <div className="admin-provider-actions"><button className="admin-reject" disabled={actionId === p._id} onClick={() => decide(p._id, 'rejected')}>{actionId === p._id ? 'Working...' : 'Reject'}</button><button className="admin-verify" disabled={actionId === p._id} onClick={() => decide(p._id, 'verified')}>{actionId === p._id ? 'Working...' : 'Verify provider'}<CheckCircle2 size={15} /></button></div>
          </article>
        ))}
      </section>}
      {(activeView === 'Overview' || activeView === 'Jobs') && <div className="admin-jobs"><div className="admin-section-heading"><div><span>Live operations</span><h2>{activeView === 'Jobs' ? 'All jobs' : 'Recent jobs'}</h2></div><span>{list.length} records</span></div>
        <div className="admin-job-filters">
          <input className={inp} placeholder="Search tracking no." onChange={(e) => setF({ ...f, q: e.target.value })} />
          <select className={inp} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All statuses</option>{STATUS.map((s) => <option key={s}>{s}</option>)}</select>
          <input className={inp} placeholder="Category (Health, Education...)" onChange={(e) => setF({ ...f, category: e.target.value })} />
          <input className={inp} placeholder="Area" onChange={(e) => setF({ ...f, area: e.target.value })} />
        </div>
        <div className="admin-job-list">{list.map((b) => <article key={b._id} className="admin-job-card"><div className="admin-job-main"><span><BriefcaseBusiness size={18} /></span><div><small>{b.tracking}</small><h3>{b.serviceName}</h3><p>{b.area} · {day(b.scheduledFor)} {b.slot || ''}</p></div></div><div className="admin-job-people"><p><small>Customer</small><b>{b.customer?.name || '—'}</b></p><p><small>Provider</small><b>{b.provider?.name || 'Waiting'}</b></p></div><div className="admin-job-status"><b>Rs {b.price}</b><Badge s={b.status} /><Link to={`/receipt/${b._id}`}>View</Link></div></article>)}</div>
      </div>}
      {activeView === 'Messages' && <section className="admin-messages"><div className="admin-section-heading"><div><span>Direct & broadcast</span><h2>Send a message</h2></div></div><form className="admin-message-card" onSubmit={sendMessage}>{actionMessage && <p className="admin-action-message success">{actionMessage}</p>}{actionError && <p className="admin-action-message error">{actionError}</p>}<label>Recipients<select value={recipient} onChange={(e) => setRecipient(e.target.value)}><option value="all">All customers & providers</option><option value="customer">All customers</option><option value="provider">All providers</option>{users.map((u) => <option key={u._id} value={u._id}>{u.name} · {u.role}</option>)}</select></label><label>Message<textarea value={messageText} onChange={(e) => setMessageText(e.target.value)} placeholder="Write a clear update or support message..." maxLength={500} /></label><div className="admin-message-footer"><span>{messageText.length}/500</span><button disabled={!messageText.trim()}><MailPlus size={16} />Send message</button></div></form></section>}
      </main>
    </div>
  );
}

export function PublicTrack() {
  const { tracking } = useParams();
  const [data, setData] = useState(null); const [qr, setQr] = useState(''); const [err, setErr] = useState('');
  useEffect(() => {
    api.get('/track/' + tracking).then((r) => setData(r.data)).catch((e) => setErr(errMsg(e)));
    api.get('/track/' + tracking + '/qr').then((r) => setQr(r.data.qr)).catch(() => {});
  }, [tracking]);
  if (err) return <div className="tracking-page"><div className="tracking-card"><h1>Tracking not found</h1><p>{err}</p></div></div>;
  if (!data) return <div className="page-loading"><span className="loader" />Loading tracking...</div>;
  const steps = ['Requested','Accepted','On the way','In Progress','Completed'];
  const current = steps.indexOf(data.status);
  return <div className="tracking-page"><section className="tracking-card"><b className="tracking-wordmark">Sahulat</b><div className="tracking-heading"><span>Public booking tracking</span><h1>{data.tracking}</h1></div><Badge s={data.status} /><div className="tracking-timeline">{steps.map((step, i) => <div className={i <= current ? 'done' : ''} key={step}><span>{i <= current ? <CheckCircle2 size={15} /> : i + 1}</span><b>{step}</b></div>)}</div><div className="tracking-details"><p><small>Service</small><b>{data.serviceName}</b></p><p><small>Area</small><b>{data.area}</b></p><p><small>Provider</small><b>{data.providerName || 'Waiting for provider'}</b></p></div>{qr && <img className="tracking-qr" src={qr} alt="Booking tracking QR code" />}<Link className="tracking-back" to="/">Back to Sahulat</Link></section></div>;
}

export function Receipt() {
  const { id } = useParams();
  const [d, setD] = useState(null); const [qr, setQr] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { api.get('/bookings/' + id).then((r) => { setD(r.data); return api.get('/track/' + r.data.booking.tracking + '/qr'); }).then((r) => setQr(r.data.qr)).catch((e) => setErr(errMsg(e))); }, [id]);
  if (err) return <p className="text-red-600">{err}</p>;
  if (!d) return <p>Loading...</p>;
  const { booking: b, logs, payment, review } = d;
  return (
    <div className={card + ' mx-auto max-w-md space-y-1 text-sm'}>
      <h2 className="text-lg font-bold">Receipt {b.tracking}</h2>
      <p>Service: {b.serviceName} ({b.category}) · {b.area}</p><p>Customer: {b.customer?.name}</p><p>Provider: {b.provider?.name || '—'}</p>
      <p>Amount: Rs {b.price} — {payment ? `PAID (ref ${payment.key.slice(0, 8)}) on ${new Date(payment.createdAt).toLocaleString()}` : 'UNPAID'}</p>
      <p>Status: <Badge s={b.status} /></p>
      {review && <p>Review: {stars(review.rating)} {review.comment}</p>}
      {qr && <div className="receipt-qr"><img src={qr} alt="QR code for public tracking" /><span><QrCode size={15} /> Scan to track publicly</span></div>}
      <h3 className="pt-2 font-semibold">Status history (read-only)</h3>
      {logs.map((l) => <p key={l._id} className="border-t py-1">{l.status} · {new Date(l.at).toLocaleString()} · {l.by?.name}</p>)}
      <button className={btn + ' mt-2'} onClick={() => window.print()}>Print</button> <Link to="/" className="ml-2 underline">Back</Link>
    </div>
  );
}

export function About() {
  return (
    <div className="about-page">
      <section className="about-hero">
        <div>
          <span className="eyebrow"><ShieldCheck size={15} /> About Sahulat</span>
          <h1>One app for the everyday things that matter.</h1>
          <p>Sahulat connects households with trusted professionals for home services, health appointments, bills and tutoring, with clear tracking and a secure wallet.</p>
        </div>
        <div className="about-visual"><img className="about-feature-photo" src="https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&w=900&q=85" alt="Sahulat community service professionals" /><div className="orbit orbit-one" /><div className="orbit orbit-two" /><span className="about-center"><ShieldCheck size={42} /></span><span className="about-float float-home"><Wrench size={18} />Home</span><span className="about-float float-health"><HeartPulse size={18} />Health</span><span className="about-float float-pay"><CreditCard size={18} />Bills</span></div>
      </section>
      <section className="role-grid">
        <article><span><UserRound /></span><h2>Customers</h2><p>Book verified providers, choose a slot and follow your job from request to completion.</p></article>
        <article><span><Users /></span><h2>Providers</h2><p>Receive matching jobs, manage applications and update work status in real time.</p></article>
        <article><span><ShieldCheck /></span><h2>Admins</h2><p>Verify providers, monitor marketplace activity and review bookings and simulated revenue.</p></article>
      </section>
    </div>
  );
}

export function Help() {
  const [md, setMd] = useState('');
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState([{ from: 'bot', text: 'Hi. Ask me about refunds, cancellations, payments or safety. I answer from Sahulat’s policy FAQ.' }]);
  useEffect(() => { api.get('/faq').then((r) => setMd(r.data.markdown)); }, []);
  const sections = md.split(/^##\s+/m).filter(Boolean).map((part) => {
    const [title, ...lines] = part.trim().split('\n');
    return { title, lines: lines.filter((line) => line.startsWith('- ')).map((line) => line.slice(2)) };
  });
  const ask = (text) => {
    const value = (text || query).trim(); if (!value) return;
    const lower = value.toLowerCase();
    const match = sections.find((section) => lower.includes(section.title.toLowerCase().split(/\s|&/)[0]) || section.lines.join(' ').toLowerCase().includes(lower));
    let answer = 'I could not find a matching policy in the Sahulat FAQ. Please contact support for booking-specific help.';
    if (match) answer = `${match.title}: ${match.lines.slice(0, 3).join(' ')}.`;
    if (/refund/.test(lower)) answer = 'Refunds: ' + (sections.find((s) => s.title.toLowerCase().includes('refund'))?.lines.join(' ') || 'Policies are loading.');
    if (/cancel/.test(lower)) answer = 'Cancellations: ' + (sections.find((s) => s.title.toLowerCase().includes('cancell'))?.lines.join(' ') || 'Policies are loading.');
    if (/pay|wallet/.test(lower)) answer = 'Payments: ' + (sections.find((s) => s.title.toLowerCase().includes('payment'))?.lines.join(' ') || 'Policies are loading.');
    if (/safe|safety/.test(lower)) answer = 'Safety: ' + (sections.find((s) => s.title.toLowerCase().includes('safety'))?.lines.join(' ') || 'Policies are loading.');
    setMessages((items) => [...items, { from: 'user', text: value }, { from: 'bot', text: answer }]); setQuery('');
  };
  return (
    <div className="help-page">
      <header className="help-header"><div><span className="eyebrow"><Headphones size={15} /> Sahulat support</span><h1>How can we help?</h1></div><div className="help-search"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ask()} placeholder="Search refunds, payments, cancellations..." /></div><img className="help-feature-photo" src="https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=700&q=85" alt="Sahulat customer support team" /></header>
      <div className="help-layout">
        <section className="faq-section">
          <h2>Frequently asked questions</h2>
          <div className="faq-grid">{sections.map((section) => (
            <article className="faq-card" key={section.title}><span className="faq-icon">{section.title.includes('Refund') ? <WalletCards /> : section.title.includes('Cancellation') ? <ChevronRight /> : section.title.includes('Safety') ? <ShieldCheck /> : <HelpCircle />}</span><h3>{section.title}</h3><p>{section.lines[0]}</p><button onClick={() => ask(section.title)}>See answer <ArrowRight size={15} /></button></article>
          ))}</div>
        </section>
        <aside className="assistant-card">
          <div className="assistant-head"><span><Bot /></span><div><b>Sahulat Assistant</b><small><i /> FAQ-powered help</small></div></div>
          <div className="assistant-messages">{messages.map((m, i) => <p key={i} className={m.from === 'user' ? 'user-message' : 'bot-message'}>{m.text}</p>)}</div>
          <div className="assistant-chips"><button onClick={() => ask('refund')}>Refund policy</button><button onClick={() => ask('cancellation')}>Cancellation</button><button onClick={() => ask('payment')}>Payments</button></div>
          <form className="assistant-input" onSubmit={(e) => { e.preventDefault(); ask(); }}><MessageCircle size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ask a policy question" /><button aria-label="Send"><ArrowRight size={17} /></button></form>
        </aside>
      </div>
    </div>
  );
}
