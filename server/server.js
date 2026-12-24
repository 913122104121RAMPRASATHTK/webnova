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
import localBilling from './routes/localBilling.js';

const { MONGODB_URI, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, PORT = 5000 } = process.env;
const mongoEnabled = process.env.ENABLE_MONGODB === 'true';
const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

const app = express();
app.use(helmet(), cors({ origin: clientUrl }), express.json({ limit: '100kb' }));
app.use('/api', localBilling);

if (mongoEnabled) {
  if (!MONGODB_URI || !JWT_SECRET) throw new Error('ENABLE_MONGODB=true requires MONGODB_URI and JWT_SECRET in server/.env');
  app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 50 }), auth);
  app.use('/api/products', products);
  app.use('/api/orders', orders);
}

app.use((err, req, res, next) => {
  const status = err.status || (err.code === 11000 ? 409 : ['ValidationError', 'CastError', 'MulterError'].includes(err.name) ? 400 : 500);
  if (status === 500) console.error(err);
  res.status(status).json({ message: err.message || 'Server error' });
});

if (mongoEnabled) {
  await mongoose.connect(MONGODB_URI);
  console.log('MongoDB connected');
  if (ADMIN_EMAIL && ADMIN_PASSWORD && !(await User.exists({ email: ADMIN_EMAIL.toLowerCase() }))) {
    await User.create({ name: 'Admin', email: ADMIN_EMAIL, passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12), role: 'admin' });
  }
} else {
  console.log('MongoDB integration is disabled; local Excel billing APIs are enabled.');
}

export const httpServer = app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));
