// Wishlist of the logged-in user (guests keep theirs in localStorage; the client merges it in after login).
//   GET    /api/wishlist              -> { ids: [...], items: [products] }
//   POST   /api/wishlist  { productId } or { productIds: [...] } (merge after login) -> { ids }
//   DELETE /api/wishlist/:productId   -> { ids }
import { Router } from 'express';
import User from '../models/User.js';
import Product from '../models/Product.js';
import { requireAuth } from '../middleware/auth.js';
import { isId, httpError } from '../validate.js';

const router = Router();
const MAX = 200;
router.use(requireAuth);

const idsOf = (user) => (user?.wishlist || []).map(String);

router.get('/', async (req, res) => {
  const user = await User.findById(req.user.id).select('wishlist').populate('wishlist');
  if (!user) throw httpError(404, 'User not found');
  const items = user.wishlist.filter(Boolean); // products deleted by their seller are skipped
  res.json({ ids: items.map((p) => String(p._id)), items });
});

router.post('/', async (req, res) => {
  const raw = Array.isArray(req.body?.productIds) ? req.body.productIds : [req.body?.productId];
  if (raw.length > MAX) throw httpError(400, `Up to ${MAX} products at a time`);
  const wanted = [...new Set(raw.filter(isId))];
  if (!wanted.length) throw httpError(400, 'Product not found');
  // only products that really exist
  const found = (await Product.find({ _id: { $in: wanted } }).select('_id')).map((p) => p._id);
  if (!found.length) throw httpError(404, 'Product not found');

  const current = await User.findById(req.user.id).select('wishlist');
  if (!current) throw httpError(404, 'User not found');
  const have = new Set(idsOf(current));
  const adding = found.filter((id) => !have.has(String(id)));
  if (have.size + adding.length > MAX) throw httpError(400, `Your wishlist is full (${MAX} products). Remove some first.`);
  const user = await User.findByIdAndUpdate(req.user.id, { $addToSet: { wishlist: { $each: adding } } }, { new: true }).select('wishlist');
  res.status(201).json({ ids: idsOf(user) });
});

router.delete('/:productId', async (req, res) => {
  if (!isId(req.params.productId)) throw httpError(404, 'Product not found');
  const user = await User.findByIdAndUpdate(req.user.id, { $pull: { wishlist: req.params.productId } }, { new: true }).select('wishlist');
  if (!user) throw httpError(404, 'User not found');
  res.json({ ids: idsOf(user) });
});

export default router;
