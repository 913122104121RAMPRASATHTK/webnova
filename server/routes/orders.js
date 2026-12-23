import { Router } from 'express';
import mongoose from 'mongoose';
import { Order, Product } from '../models/index.js';
import { requireUser, requireAdmin } from '../middleware/auth.js';

const router = Router();
const fail = (message) => Object.assign(new Error(message), { status: 400 });

router.post('/', requireUser, async (req, res) => {
  const { items, name, phone, address } = req.body || {};
  if (!Array.isArray(items) || !items.length || items.length > 50) throw fail('Your cart is empty');
  let order;
  await mongoose.connection.transaction(async (session) => {
    const lines = [];
    for (const { id, quantity } of items) {
      if (!Number.isInteger(quantity) || quantity < 1) throw fail('Invalid quantity');
      const p = await Product.findOneAndUpdate(
        { _id: id, isActive: true, stockQuantity: { $gte: quantity } },
        { $inc: { stockQuantity: -quantity } }, { session, new: true });
      if (!p) throw fail('An item is out of stock or unavailable. Please update your cart.');
      lines.push({ product: p._id, name: p.name, price: p.sellingPrice, quantity });
    }
    const total = lines.reduce((s, l) => s + l.price * l.quantity, 0);
    [order] = await Order.create([{ user: req.user._id, items: lines, total, name, phone, address }], { session });
  });
  res.status(201).json(order);
});
router.get('/mine', requireUser, async (req, res) => res.json(await Order.find({ user: req.user._id }).sort('-createdAt')));
router.get('/all', requireAdmin, async (req, res) => res.json(await Order.find().sort('-createdAt').limit(200)));
router.patch('/:id', requireAdmin, async (req, res) => {
  const { status, paid } = req.body || {};
  await mongoose.connection.transaction(async (session) => {
    const o = await Order.findById(req.params.id).session(session);
    if (!o || o.status === 'Cancelled') throw fail('This order cannot be changed');
    if (status === 'Cancelled') {
      if (['Shipped', 'Delivered'].includes(o.status)) throw fail('A shipped order cannot be cancelled');
      for (const l of o.items)
        await Product.updateOne({ _id: l.product }, { $inc: { stockQuantity: l.quantity } }, { session });
    }
    if (status) o.status = status;
    if (paid) o.paymentStatus = 'Paid';
    await o.save({ session });
  });
  res.json({ ok: true });
});
export default router;
