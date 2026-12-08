import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { User, Notification } from './models.js';

let io;
export function initSocket(server, origin) {
  io = new Server(server, { cors: { origin } });
  
  io.use(async (s, next) => {
    try {
      const { id } = jwt.verify(s.handshake.auth.token, process.env.JWT_SECRET);
      s.user = await User.findById(id);
      if (!s.user) throw new Error();
      next();
    } catch { next(new Error('unauthorized')); }
  });
  io.on('connection', (s) => {
    s.join('user:' + s.user.id);                      
    if (s.user.role === 'provider' && s.user.providerStatus === 'verified') s.join('providers');
  });
}
export const emit = (room, ev, data) => io?.to(room).emit(ev, data);
export const joinProviders = (userId) => io?.in('user:' + userId).socketsJoin('providers');


export async function notify(userId, text, booking) {
  const n = await Notification.create({ user: userId, text, booking });
  emit('user:' + userId, 'notification', n);
  return n;
}
