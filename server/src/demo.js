import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { User } from './models.js';
import { wrap } from './middleware.js';

const r = Router();
const demoRoles = new Set(['customer', 'provider', 'admin']);
const clean = (user) => {
  const result = user.toObject();
  delete result.password;
  return result;
};

r.post('/auth/demo', wrap(async (req, res) => {
  if (process.env.DEMO_MODE !== 'true') return res.status(404).json({ message: 'Demo login is unavailable' });
  const { role } = req.body;
  if (!demoRoles.has(role)) return res.status(400).json({ message: 'Invalid demo role' });
  const user = await User.findOne({ email: `demo-${role}@example.invalid`, role });
  if (!user) return res.status(503).json({ message: 'Demo accounts are not initialized' });
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '2h' });
  res.json({ token, user: clean(user) });
}));

export default r;
