import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';

export async function requireUser(req, res, next) {
  try {
    const { id } = jwt.verify((req.headers.authorization || '').slice(7), process.env.JWT_SECRET);
    req.user = await User.findById(id);
  } catch { req.user = null; }
  if (!req.user) return res.status(401).json({ message: 'Please log in' });
  next();
}
export const requireAdmin = [requireUser, (req, res, next) =>
  req.user.role === 'admin' ? next() : res.status(403).json({ message: 'Admins only' })];
