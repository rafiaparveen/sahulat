import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, connect } from './api';

const Ctx = createContext();
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [socket, setSocket] = useState(null);
  const [notes, setNotes] = useState([]);
  const [toast, setToast] = useState(null);
  const seenNotifications = useRef(new Set());

  const refresh = useCallback(() => api.get('/auth/me').then((r) => setUser(r.data)), []);
  useEffect(() => {
    if (!localStorage.getItem('token')) return setReady(true);
    refresh().catch(() => localStorage.removeItem('token')).finally(() => setReady(true));
  }, [refresh]);

  useEffect(() => {
    if (!user?._id) return;
    let active = true;
    let refreshing = false;
    seenNotifications.current = new Set();
    const refreshNotifications = async (announceNew = false) => {
      if (refreshing) return;
      refreshing = true;
      try {
        const { data } = await api.get('/notifications');
        if (!active) return;
        const items = data.items || [];
        const fresh = announceNew && items.find((n) => !n.read && !seenNotifications.current.has(n._id));
        items.forEach((n) => seenNotifications.current.add(n._id));
        setNotes(items);
        if (fresh) setToast(fresh.text);
      } catch (error) {
        console.error('Failed to refresh notifications', error);
      } finally {
        refreshing = false;
      }
    };
    const s = connect(localStorage.getItem('token'));
    setSocket(s);
    refreshNotifications();
    const timer = setInterval(() => refreshNotifications(true), 10000);
    s.on('notification', (n) => {
      if (!seenNotifications.current.has(n._id)) {
        seenNotifications.current.add(n._id);
        setNotes((p) => [n, ...p.filter((item) => item._id !== n._id)]);
        setToast(n.text);
      }
    });
    return () => {
      active = false;
      clearInterval(timer);
      s.close();
    };
  }, [user?._id]);

  const login = (token, u) => { localStorage.setItem('token', token); setUser(u); };
  const updateProfile = (data) => api.patch('/auth/me', data).then((r) => { setUser(r.data); return r.data; });
  const logout = () => { localStorage.removeItem('token'); setUser(null); setSocket(null); setNotes([]); seenNotifications.current.clear(); };
  const markRead = () => api.patch('/notifications/read').then(() => setNotes((p) => p.map((n) => ({ ...n, read: true }))));
  const unread = notes.filter((n) => !n.read).length;

  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(null), 4500); return () => clearTimeout(timer); }, [toast]);
  return <Ctx.Provider value={{ user, ready, socket, notes, unread, login, logout, markRead, refresh, updateProfile, toast }}>{children}</Ctx.Provider>;
}
