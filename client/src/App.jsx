import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, NavLink, useLocation } from 'react-router-dom';
import { Bell, CircleHelp, Info, LogOut, Menu, Pencil, ShieldCheck, WalletCards, X } from 'lucide-react';
import { AuthProvider, useAuth } from './auth';
import { About, AuthPage, Help, Home, Landing, Profile, PublicTrack, Receipt } from './pages';

function Nav() {
  const { user, logout, notes, unread, markRead, toast } = useAuth();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const location = useLocation();
  if (user?.role === 'admin' && location.pathname === '/dashboard') return null;

  return (
    <header className="site-header">
      <nav className="nav-shell">
        <Link to={user ? '/dashboard' : '/'} className="brand" aria-label="Sahulat home"><img className="brand-logo" src="/sahulat-purple-logo.png" alt="Sahulat - One App Every Service" /></Link>

        {user && (
          <>
            <div className="nav-links">
              <NavLink to="/dashboard" end>Home</NavLink>
              <NavLink to="/help">Help</NavLink>
              <NavLink to="/about">About</NavLink>
            </div>
            <div className="nav-actions">
              {user.role === 'customer' && <span className="wallet-chip"><WalletCards size={16} /> Rs {user.wallet.toLocaleString()}</span>}
              <button className="icon-button notification-button" onClick={() => setOpen(!open)} aria-label="Notifications">
                <Bell size={19} />{unread > 0 && <span className="notification-count">{unread}</span>}
              </button>
              <Link to="/profile" className="profile-chip" title="Edit profile"><span>{user.name.charAt(0).toUpperCase()}</span><div><b>{user.name}</b><small>{user.role}</small></div><Pencil className="profile-edit-icon" size={14} /></Link>
              <button className="icon-button logout-button" onClick={logout} aria-label="Logout"><LogOut size={18} /></button>
              {open && (
                <div className="notification-panel">
                  <div className="panel-heading"><b>Notifications</b><button onClick={markRead}>Mark all read</button></div>
                  {notes.length === 0 ? <p className="empty-note">You're all caught up.</p> : notes.slice(0, 8).map((n) => (
                    <div key={n._id} className={`note-item ${n.read ? '' : 'unread'}`}><span /><p>{n.text}</p></div>
                  ))}
                </div>
              )}
            </div>
            <button className="mobile-menu-button icon-button" onClick={() => setMenu(!menu)} aria-label="Menu">{menu ? <X /> : <Menu />}</button>
            {menu && <div className="mobile-menu">
              <Link to="/dashboard" onClick={() => setMenu(false)}>Home</Link>
              <Link to="/help" onClick={() => setMenu(false)}><CircleHelp size={17} /> Help</Link>
              <Link to="/about" onClick={() => setMenu(false)}><Info size={17} /> About</Link>
              <Link to="/profile" onClick={() => setMenu(false)}><Pencil size={17} /> Edit profile</Link>
              <button onClick={logout}><LogOut size={17} /> Logout</button>
            </div>}
          </>
        )}
        {!user && <div className="guest-links"><Link to="/about">About</Link><Link to="/help">Help</Link><Link className="guest-login" to="/login">Login</Link><Link className="guest-register" to="/register">Register</Link></div>}
      </nav>
      {toast && <div className="socket-toast" role="status"><Bell size={18} /><div><small>Live notification</small><b>{toast}</b></div></div>}
    </header>
  );
}

function Guard({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <div className="page-loading"><span className="loader" />Loading Sahulat...</div>;
  return user ? children : <Navigate to="/login" />;
}

function Root() {
  const { ready } = useAuth();
  if (!ready) return <div className="page-loading"><span className="loader" />Loading Sahulat...</div>;
  return <Landing />;
}

function Dashboard() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="page-loading"><span className="loader" />Loading Sahulat...</div>;
  return user ? <Home /> : <Navigate to="/login" />;
}

function Footer() {
  const { user } = useAuth();
  const location = useLocation();
  if (user?.role === 'admin' && location.pathname === '/dashboard') return null;
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand"><b className="footer-wordmark">Sahulat</b><p>One trusted platform for everyday household, health and education services across Pakistan.</p></div>
        <div><h3>Explore</h3><Link to="/about">About Sahulat</Link><Link to="/help">Help Centre</Link><Link to="/register">Become a Customer</Link></div>
        <div><h3>Services</h3><span>Home & repairs</span><span>Health services</span><span>Bills & top-ups</span><span>Education</span></div>
        <div><h3>Support</h3><a href="mailto:support@sahulat.pk">support@sahulat.pk</a><a href="tel:+9221111724685">+92 21 111 729 468</a><span>Mon-Sat, 9:00 AM-9:00 PM</span></div>
      </div>
      <div className="footer-bottom"><span>© 2026 Sahulat. All rights reserved.</span><span>Privacy · Terms · Safety</span></div>
    </footer>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Nav />
        <main className="app-main">
          <Routes>
            <Route path="/" element={<Root />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="/help" element={<Help />} />
            <Route path="/about" element={<About />} />
            <Route path="/track/:tracking" element={<PublicTrack />} />
            <Route path="/profile" element={<Guard><Profile /></Guard>} />
            <Route path="/receipt/:id" element={<Guard><Receipt /></Guard>} />
            <Route path="/*" element={<Guard><Home /></Guard>} />
          </Routes>
        </main>
        <Footer />
      </AuthProvider>
    </BrowserRouter>
  );
}
