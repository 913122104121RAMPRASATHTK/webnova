import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from './models/index.js';
import auth from './routes/auth.js';
import products from './routes/products.js';
import orders from './routes/orders.js';

const { MONGODB_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, CLIENT_URL, PORT = 5000 } = process.env;
if (!MONGODB_URI || !JWT_SECRET) throw new Error('Set MONGODB_URI and JWT_SECRET in server/.env');

const app = express();
app.use(helmet(), cors({ origin: CLIENT_URL }), express.json({ limit: '100kb' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 50 }), auth);
app.use('/api/products', products);
app.use('/api/orders', orders);
app.use((err, req, res, next) => {
  const status = err.status || (err.code === 11000 ? 409 : ['ValidationError', 'CastError', 'MulterError'].includes(err.name) ? 400 : 500);
  if (status === 500) console.error(err);
  res.status(status).json({ message: err.code === 11000 ? 'That email or SKU already exists' : status === 500 ? 'Server error' : err.message });
});

await mongoose.connect(MONGODB_URI);
console.log('MongoDB Atlas connected');
if (ADMIN_EMAIL && ADMIN_PASSWORD && !(await User.exists({ email: ADMIN_EMAIL.toLowerCase() })))
  await User.create({ name: 'Admin', email: ADMIN_EMAIL, passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12), role: 'admin' });
app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));
