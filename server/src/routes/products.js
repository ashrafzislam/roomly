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

// GET /api/products?search=&category=&minPrice=&maxPrice=&minRating=4&inStock=1&color=Black&has3d=1&featured=1&ids=a,b
//                  &sort=relevance|newest|price-asc|price-desc|rating&page=1&limit=24
// Without page/limit it returns a plain array (all matching products), as before (used by the chat and older pages).
const HAS_3D = { $or: [{ 'media.model': { $nin: [null, ''] } }, { modelUrl: { $nin: [null, ''] } }] };

function buildFilters(q) {
  const and = [];
  const base = searchFilter(q.search);
  if (base.$and) and.push(...base.$and);
  if (q.category && q.category !== 'All') and.push({ category: String(q.category).slice(0, 60) });
  if (q.featured === '1') and.push({ featured: true });
  if (q.ids !== undefined) and.push({ _id: { $in: String(q.ids).split(',').filter(isId).slice(0, 60) } }); // wishlist / compare
  const minRating = Number(q.minRating);
  if (minRating >= 1 && minRating <= 5) and.push({ ratingAvg: { $gte: minRating } });
  if (q.inStock === '1') and.push({ stock: { $gt: 0 } });
  if (q.has3d === '1') and.push(HAS_3D);
  // everything except price and colour: the panel shows the price range and colours available for these
  const scope = and.length ? { $and: [...and] } : {};
  if (q.color) {
    const colors = String(q.color).split(',').map((c) => c.trim()).filter(Boolean).slice(0, 10);
    if (colors.length) and.push({ colors: { $in: colors.map((c) => new RegExp(`^${escapeRegex(c)}$`, 'i')) } });
  }
  const num = (v) => (v === '' || v === undefined || !Number.isFinite(Number(v)) ? null : Math.max(0, Number(v)));
  const min = num(q.minPrice), max = num(q.maxPrice);
  if (min !== null || max !== null) and.push({ price: { ...(min !== null ? { $gte: min } : {}), ...(max !== null ? { $lte: max } : {}) } });
  return { filter: and.length ? { $and: and } : {}, scope };
}

// "relevance": name matches first, then category, then description; without a search: featured, then newest
function relevanceStages(search) {
  const words = String(search || '').trim().split(/\s+/).filter(Boolean).slice(0, 6).map(escapeRegex);
  const hit = (field, weight) => words.map((w) => ({ $cond: [{ $regexMatch: { input: { $ifNull: [field, ''] }, regex: w, options: 'i' } }, weight, 0] }));
  return [
    { $addFields: { _score: words.length ? { $add: [...hit('$name', 10), ...hit('$category', 4), ...hit('$description', 1)] } : 0 } },
    { $sort: { _score: -1, featured: -1, createdAt: -1, _id: -1 } },
  ];
}

router.get('/', async (req, res) => {
  const { filter, scope } = buildFilters(req.query);
  const sortKey = req.query.sort === 'relevance' || SORTS[req.query.sort] ? req.query.sort : 'newest';

  if (req.query.page === undefined && req.query.limit === undefined) {
    return res.json(await Product.find(filter).sort(SORTS[sortKey] || SORTS.newest).limit(500));
  }
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 24, 1), 60);
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 1000);
  const skip = (page - 1) * limit;
  const itemsQuery = sortKey === 'relevance'
    ? Product.aggregate([{ $match: filter }, ...relevanceStages(req.query.search), { $skip: skip }, { $limit: limit }, { $project: { _score: 0 } }])
    : Product.find(filter).sort(SORTS[sortKey]).skip(skip).limit(limit);
  const [items, total, range, colors] = await Promise.all([
    itemsQuery,
    Product.countDocuments(filter),
    // price range and colours of the current search/category/other filters, for the filter panel
    Product.aggregate([{ $match: scope }, { $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } }]),
    Product.aggregate([{ $match: scope }, { $unwind: '$colors' }, { $group: { _id: { $toLower: '$colors' }, name: { $first: '$colors' }, count: { $sum: 1 } } }, { $sort: { count: -1, name: 1 } }, { $limit: 24 }]),
  ]);
  res.json({
    items, total, page, pages: Math.max(Math.ceil(total / limit), 1), limit,
    priceRange: { min: range[0]?.min ?? 0, max: range[0]?.max ?? 0 },
    colors: colors.map((c) => ({ name: c.name, count: c.count })),
  });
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
