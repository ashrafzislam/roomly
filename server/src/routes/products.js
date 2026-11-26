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

const escapeRegex = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  'price-asc': { price: 1, _id: 1 },
  'price-desc': { price: -1, _id: -1 },
};

// Search matches the name, category or description; every word must match somewhere ("brass lamp")
function searchFilter(search) {
  const words = String(search || '').trim().split(/\s+/).filter(Boolean).slice(0, 6);
  if (!words.length) return {};
  return {
    $and: words.map((w) => {
      const re = { $regex: escapeRegex(w), $options: 'i' };
      return { $or: [{ name: re }, { category: re }, { description: re }] };
    }),
  };
}

// GET /api/products?search=&category=&featured=1&minPrice=&maxPrice=&sort=newest|price-asc|price-desc&page=1&limit=24
// Without page/limit it returns a plain array (all matching products), as before.
router.get('/', async (req, res) => {
  const { search, category, minPrice, maxPrice } = req.query;
  const base = searchFilter(search);
  if (category && category !== 'All') base.category = String(category);
  if (req.query.featured === '1') base.featured = true;
  const filter = { ...base };
  const min = Number(minPrice), max = Number(maxPrice);
  if (Number.isFinite(min) && minPrice !== '' && minPrice !== undefined) filter.price = { ...filter.price, $gte: min };
  if (Number.isFinite(max) && maxPrice !== '' && maxPrice !== undefined) filter.price = { ...filter.price, $lte: max };
  const sort = SORTS[req.query.sort] || SORTS.newest;

  if (req.query.page === undefined && req.query.limit === undefined) {
    return res.json(await Product.find(filter).sort(sort));
  }
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 24, 1), 60);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const [items, total, range] = await Promise.all([
    Product.find(filter).sort(sort).skip((page - 1) * limit).limit(limit),
    Product.countDocuments(filter),
    // price range of the current search/category (ignores the price filter), for the price slider
    Product.aggregate([{ $match: base }, { $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } }]),
  ]);
  res.json({ items, total, page, pages: Math.max(Math.ceil(total / limit), 1), limit, priceRange: { min: range[0]?.min ?? 0, max: range[0]?.max ?? 0 } });
});

// GET /api/products/categories            -> ["Furniture", ...]
// GET /api/products/categories?counts=1   -> [{ name: "Furniture", count: 36, thumb }, ...] (largest first)
router.get('/categories', async (req, res) => {
  if (!req.query.counts) return res.json(await Product.distinct('category'));
  const rows = await Product.aggregate([
    { $sort: { featured: -1, createdAt: -1 } },
    { $group: { _id: '$category', count: { $sum: 1 }, thumb: { $first: { $ifNull: ['$media.thumb', '$image'] } } } },
    { $sort: { count: -1, _id: 1 } },
  ]);
  res.json(rows.map((r) => ({ name: r._id, count: r.count, thumb: r.thumb || '' })));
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
      product.set('media.gallery', []);
    }
    if (data.modelUrl !== undefined && data.modelUrl !== product.modelUrl) {
      product.set('media.model', undefined);
      product.set('arModelUrl', '');
      product.set('iosModelUrl', '');
    }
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
