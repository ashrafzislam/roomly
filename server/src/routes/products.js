import { Router } from 'express';
import Product from '../models/Product.js';
import { requireAuth, requireSeller } from '../middleware/auth.js';

const router = Router();

const EDITABLE = ['name', 'description', 'category', 'price', 'stock', 'colors', 'sizes', 'image', 'modelUrl', 'featured'];

function pick(body) {
  const data = {};
  for (const key of EDITABLE) if (body[key] !== undefined) data[key] = body[key];
  return data;
}

// GET /api/products?search=&category=
router.get('/', async (req, res) => {
  const { search, category } = req.query;
  const filter = {};
  // Escape regex symbols so a search like "(" or "c++" doesn't break the query
  if (search) filter.name = { $regex: String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (category && category !== 'All') filter.category = String(category);
  // _id breaks ties so products created at the same moment always come back in the same order
  const products = await Product.find(filter).sort({ createdAt: -1, _id: -1 });
  res.json(products);
});

// GET /api/products/categories
router.get('/categories', async (req, res) => {
  res.json(await Product.distinct('category'));
});

// GET /api/products/mine  (seller's own products)
router.get('/mine', requireAuth, requireSeller, async (req, res) => {
  res.json(await Product.find({ seller: req.user.id }).sort({ createdAt: -1 }));
});

// GET /api/products/:id
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch {
    res.status(404).json({ message: 'Product not found' });
  }
});

// POST /api/products  (seller)
router.post('/', requireAuth, requireSeller, async (req, res) => {
  try {
    const product = await Product.create({ ...pick(req.body), seller: req.user.id });
    res.status(201).json(product);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PUT /api/products/:id  (seller, own product only)
router.put('/:id', requireAuth, requireSeller, async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, seller: req.user.id });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    const data = pick(req.body);
    // A new photo/model from the seller replaces the optimised copies, so the shop shows what they uploaded
    if (data.image !== undefined && data.image !== product.image) {
      product.set('media.photo', undefined);
      product.set('media.thumb', undefined);
    }
    if (data.modelUrl !== undefined && data.modelUrl !== product.modelUrl) product.set('media.model', undefined);
    product.set(data);
    await product.save();
    res.json(product);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// DELETE /api/products/:id  (seller, own product only)
router.delete('/:id', requireAuth, requireSeller, async (req, res) => {
  const product = await Product.findOneAndDelete({ _id: req.params.id, seller: req.user.id });
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json({ message: 'Product deleted' });
});

export default router;
