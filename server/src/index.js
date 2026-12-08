import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import mongoose from 'mongoose';
import { initSocket } from './socket.js';
import routes from './routes.js';
import demoRoutes from './demo.js';

const allowedOrigins = new Set([
  process.env.CLIENT_URL || 'http://localhost:5173',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);
const app = express();

app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || process.env.VERCEL === '1' || allowedOrigins.has(origin));
  }
}));
app.use(express.json());
app.use('/uploads', express.static(process.env.VERCEL === '1' ? '/tmp/sahulat-uploads' : 'uploads'));
app.use('/api', demoRoutes);
app.use('/api', routes);
app.use((e, req, res, next) => res.status(e.status || 500).json({ message: e.message }));

export async function connectMongo() {
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connect(process.env.MONGO_URI);
}

export { app };

if (process.env.VERCEL !== '1') {
  await connectMongo();
  const server = http.createServer(app);
  initSocket(server, (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)));
  server.listen(process.env.PORT || 5000, () => console.log('Sahulat API running on port', process.env.PORT || 5000));
}
