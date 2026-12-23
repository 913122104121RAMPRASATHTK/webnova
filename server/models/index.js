import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const opts = { timestamps: true };

export const User = model('User', new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin', 'customer'], default: 'customer' },
}, opts));

// All money is stored as whole paise
const product = new Schema({
  name: { type: String, required: true, trim: true },
  description: String,
  category: { type: String, required: true, trim: true },
  sku: { type: String, required: true, unique: true, trim: true },
  imageUrl: String,
  imagePublicId: String,
  originalPrice: { type: Number, required: true, min: 0 },
  discountType: { type: String, enum: ['percent', 'fixed'], default: 'percent' },
  discountValue: { type: Number, default: 0, min: 0 },
  sellingPrice: Number,
  stockQuantity: { type: Number, required: true, min: 0, validate: Number.isInteger },
  isActive: { type: Boolean, default: true },
}, opts);
product.pre('validate', function (next) {
  const off = this.discountType === 'percent'
    ? Math.round(this.originalPrice * this.discountValue / 100) : this.discountValue;
  if (off > this.originalPrice) this.invalidate('discountValue', 'Discount cannot exceed the price');
  this.sellingPrice = this.originalPrice - off;
  next();
});
export const Product = model('Product', product);

export const Order = model('Order', new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  items: [{ product: Schema.Types.ObjectId, name: String, price: Number, quantity: Number }],
  total: Number,
  name: { type: String, required: true },
  phone: { type: String, required: true, match: [/^\+[1-9]\d{7,14}$/, 'Use a phone number like +919876543210'] },
  address: { type: String, required: true },
  paymentMethod: { type: String, default: 'COD' },
  paymentStatus: { type: String, default: 'Pay on Delivery' },
  status: { type: String, default: 'Pending', enum: ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'] },
}, opts));
