import axios from 'axios';
import { io } from 'socket.io-client';
export const API = import.meta.env.VITE_API || (import.meta.env.PROD ? '' : 'http://localhost:5000');
export const api = axios.create({ baseURL: API + '/api' });
api.interceptors.request.use((c) => {
  const t = localStorage.getItem('token');
  if (t) c.headers.Authorization = 'Bearer ' + t;
  return c;
});
export const connect = (token) => {
  const socketUrl = import.meta.env.VITE_SOCKET_URL || (import.meta.env.PROD ? '' : API);
  return socketUrl ? io(socketUrl, { auth: { token }, transports: ['websocket', 'polling'], reconnection: true, reconnectionAttempts: 10, reconnectionDelay: 500 }) : null;
};
export const errMsg = (e) => e.response?.data?.message || e.message;
