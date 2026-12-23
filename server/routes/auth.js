import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';

const router = Router();
const session = (u) => ({
  token: jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '1d' }),
  user: { name: u.name, email: u.email, role: u.role },
});
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (typeof password !== 'string' || password.length < 8)
    return res.status(400).json({ message: 'Password needs at least 8 characters' });
  res.status(201).json(session(await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12) })));
});
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const u = await User.findOne({ email: String(email).toLowerCase() });
  if (!u || !(await bcrypt.compare(String(password), u.passwordHash)))
    return res.status(401).json({ message: 'Wrong email or password' });
  res.json(session(u));
});
export default router;
