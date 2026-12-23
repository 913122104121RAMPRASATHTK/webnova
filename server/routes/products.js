import { Router } from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { Product } from '../models/index.js';
import { requireAdmin } from '../middleware/auth.js';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype)),
});
const send = (buffer) => new Promise((ok, fail) =>
  cloudinary.uploader.upload_stream({ folder: 'webnova', allowed_formats: ['jpg', 'png', 'webp'] },
    (e, r) => (e ? fail(e) : ok(r))).end(buffer));

async function save(req, res) {
  const p = req.params.id ? await Product.findById(req.params.id) : new Product();
  if (!p) return res.status(404).json({ message: 'Product not found' });
  const b = req.body;
  for (const k of ['name', 'description', 'category', 'sku', 'discountType', 'stockQuantity', 'isActive'])
    if (b[k] !== undefined) p[k] = b[k];
  p.originalPrice = Math.round(Number(b.price) * 100);
  p.discountValue = b.discountType === 'fixed' ? Math.round(Number(b.discount) * 100) : Number(b.discount);
  await p.validate();
  const old = p.imagePublicId;
  if (req.file) {
    const r = await send(req.file.buffer);
    p.imageUrl = r.secure_url;
    p.imagePublicId = r.public_id;
  }
  await p.save();
  if (req.file && old) await cloudinary.uploader.destroy(old).catch(console.error);
  res.json(p);
}

const router = Router();
router.get('/', async (req, res) => res.json(await Product.find({ isActive: true }).sort('name')));
router.get('/all', requireAdmin, async (req, res) => res.json(await Product.find().sort('-createdAt')));
router.post('/', requireAdmin, upload.single('image'), save);
router.put('/:id', requireAdmin, upload.single('image'), save);
router.delete('/:id', requireAdmin, async (req, res) => {
  const p = await Product.findByIdAndDelete(req.params.id);
  if (p?.imagePublicId) await cloudinary.uploader.destroy(p.imagePublicId).catch(console.error);
  res.json({ ok: true });
});
export default router;
