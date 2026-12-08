import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, connect } from './api';

const Ctx = createContext();
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [socket, setSocket] = useState(null);
  const [notes, setNotes] = useState([]);
  const [toast, setToast] = useState(null);

  const refresh = useCallback(() => api.get('/auth/me').then((r) => setUser(r.data)), []);
  useEffect(() => {
    if (!localStorage.getItem('token')) return setReady(true);
    refresh().catch(() => localStorage.removeItem('token')).finally(() => setReady(true));
  }, [refresh]);

  useEffect(() => {
    if (!user?._id) return;
    const s = connect(localStorage.getItem('token'));
    setSocket(s);
    api.get('/notifications').then((r) => setNotes(r.data.items));
    s.on('notification', (n) => {
      setNotes((p) => [n, ...p]);
      setToast(n.text);
    });
    return () => s.close();
  }, [user?._id]);

  const login = (token, u) => { localStorage.setItem('token', token); setUser(u); };
  const updateProfile = (data) => api.patch('/auth/me', data).then((r) => { setUser(r.data); return r.data; });
  const logout = () => { localStorage.removeItem('token'); setUser(null); setSocket(null); setNotes([]); };
  const markRead = () => api.patch('/notifications/read').then(() => setNotes((p) => p.map((n) => ({ ...n, read: true }))));
  const unread = notes.filter((n) => !n.read).length;

  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(null), 4500); return () => clearTimeout(timer); }, [toast]);
  return <Ctx.Provider value={{ user, ready, socket, notes, unread, login, logout, markRead, refresh, updateProfile, toast }}>{children}</Ctx.Provider>;
}
