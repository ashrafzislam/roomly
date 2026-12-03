import { Router } from 'express';
import Product from '../models/Product.js';
import { requireAuth, requireSeller } from '../middleware/auth.js';
import { isId } from '../validate.js';
import { cleanSize, formatDimensions } from '../size.js';
import { isOwnUpload, productFiles, deleteUnused, sweepOrphans } from '../blob.js';

const router = Router();

// image, modelUrl and photos are handled by applyMedia()
const EDITABLE = ['name', 'description', 'category', 'price', 'stock', 'colors', 'sizes', 'featured'];

function pick(body) {
  const data = {};
  for (const key of EDITABLE) if (body[key] !== undefined) data[key] = body[key];
  // size from the three W/D/H inputs; the text version is kept in step for the chat and older pages
  if (body.size !== undefined) {
    const size = cleanSize(body.size);
    data.size = size ? { ...size, source: 'seller' } : undefined;
    data.dimensions = size ? formatDimensions(size) : '';
  }
  return data;
}

const MAX_PHOTOS = 5;
const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

// Photos and 3D model from the product form.
//   photos: [{ photo, thumb }] (main photo first): uploaded WebP files (routes/uploads.js) or photos the product already has
//   modelUrl + arModelUrl: an uploaded model with its AR copy, or a pasted URL (then there is no AR copy)
// Files must be this seller's uploads or already on the product, so nobody can attach another seller's files.
function applyMedia(product, body, sellerId) {
  const before = new Set(productFiles(product));
  const allowed = (url) => before.has(url) || isOwnUpload(url, sellerId);

  if (Array.isArray(body.photos)) {
    const photos = body.photos
      .filter((x) => x && typeof x.photo === 'string' && x.photo)
      .map((x) => ({ photo: x.photo, thumb: typeof x.thumb === 'string' && x.thumb ? x.thumb : x.photo }));
    if (photos.some((x) => !allowed(x.photo) || !allowed(x.thumb))) throw badRequest('Unknown photo, please upload it again');
    if (photos.length > MAX_PHOTOS && photos.some((x) => !before.has(x.photo))) throw badRequest(`Up to ${MAX_PHOTOS} photos per product`);
    const [main, ...rest] = photos;
    product.set('media.photo', main?.photo);
    product.set('media.thumb', main?.thumb);
    product.set('media.gallery', rest);
    // image (the plain photo URL) is the first photo, or the pasted "advanced" URL when there are no photos
    product.set('image', main ? main.photo : String(body.image ?? product.image ?? ''));
  } else if (body.image !== undefined && body.image !== product.image) {
    // older clients: a new image URL replaces the optimised copies
    product.set('media.photo', undefined);
    product.set('media.thumb', undefined);
    product.set('media.gallery', []);
    product.set('image', String(body.image));
  }

  const removingModel = body.modelUrl === '' && product.media?.model;
  if (body.modelUrl !== undefined && (String(body.modelUrl) !== (product.modelUrl || '') || removingModel)) {
    const modelUrl = String(body.modelUrl).trim();
    const uploaded = isOwnUpload(modelUrl, sellerId);
    const ar = typeof body.arModelUrl === 'string' && uploaded && isOwnUpload(body.arModelUrl, sellerId) ? body.arModelUrl : '';
    product.set('modelUrl', modelUrl);
    product.set('media.model', undefined); // optimised demo copy and its credit belonged to the old model
    product.set('media.credit', undefined);
    product.set('arModelUrl', ar);
    product.set('iosModelUrl', ''); // iPhone: model-viewer converts the model to USDZ itself
  }
  return [...before];
}

const escapeRegex = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  'price-asc': { price: 1, _id: 1 },
  'price-desc': { price: -1, _id: -1 },
  rating: { ratingAvg: -1, ratingCount: -1, _id: -1 },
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
  if (req.query.ids !== undefined) base._id = { $in: String(req.query.ids).split(',').filter(isId).slice(0, 60) }; // wishlist / compare
  const minRating = Number(req.query.minRating);
  if (minRating >= 1 && minRating <= 5) base.ratingAvg = { $gte: minRating };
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
    const product = new Product({ ...pick(req.body), seller: req.user.id });
    applyMedia(product, req.body, req.user.id);
    await product.save();
    await sweepOrphans(req.user.id);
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
    const before = applyMedia(product, req.body, req.user.id);
    product.set(pick(req.body));
    await product.save();
    // photos/models the seller removed or replaced (only uploaded files; demo catalogue files are never deleted)
    const now = new Set(productFiles(product));
    await deleteUnused(before.filter((u) => !now.has(u)));
    await sweepOrphans(req.user.id);
    res.json(product);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// DELETE /api/products/:id  (seller, own product only). Also deletes its uploaded photos and models.
router.delete('/:id', requireAuth, requireSeller, async (req, res) => {
  const product = await Product.findOneAndDelete({ _id: req.params.id, seller: req.user.id });
  if (!product) return res.status(404).json({ message: 'Product not found' });
  await deleteUnused(productFiles(product));
  res.json({ message: 'Product deleted' });
});

export default router;
