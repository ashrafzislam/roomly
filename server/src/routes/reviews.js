// Product reviews and ratings.
//   GET    /api/products/:id/reviews?page=1&limit=10&sort=newest|highest|lowest
//   POST   /api/products/:id/reviews   { rating, title, body }  (customer: creates or updates their own review)
//   DELETE /api/reviews/:id            (the review's author, or an admin)
import { Router } from 'express';
import mongoose from 'mongoose';
import Review from '../models/Review.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { isId, str, int, httpError } from '../validate.js';

export const productReviews = Router({ mergeParams: true });
export const reviewRoutes = Router();

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  highest: { rating: -1, createdAt: -1 },
  lowest: { rating: 1, createdAt: -1 },
};

// Recalculates Product.ratingAvg / ratingCount from the reviews (after create, edit or delete)
export async function updateProductRating(productId) {
  const [row] = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(String(productId)) } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Product.updateOne(
    { _id: productId },
    { ratingAvg: row ? Math.round(row.avg * 10) / 10 : 0, ratingCount: row?.count || 0 }
  );
}

const publicReview = (r) => ({
  _id: r._id,
  rating: r.rating,
  title: r.title,
  body: r.body,
  verified: r.verified,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
  user: { _id: r.user?._id ?? r.user, name: r.user?.name ? r.user.name.split(' ')[0] : 'Customer' }, // first name only
});

productReviews.get('/', optionalAuth, async (req, res) => {
  if (!isId(req.params.id)) throw httpError(404, 'Product not found');
  const product = new mongoose.Types.ObjectId(req.params.id);
  const limit = int(req.query.limit, { min: 1, max: 50, fallback: 10 });
  const page = int(req.query.page, { min: 1, max: 1000, fallback: 1 });
  const sort = SORTS[req.query.sort] || SORTS.newest;

  const [items, dist, mine] = await Promise.all([
    Review.find({ product }).sort(sort).skip((page - 1) * limit).limit(limit).populate('user', 'name'),
    Review.aggregate([{ $match: { product } }, { $group: { _id: '$rating', count: { $sum: 1 } } }]),
    req.user ? Review.findOne({ product, user: req.user.id }).populate('user', 'name') : null,
  ]);
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const d of dist) distribution[d._id] = d.count;
  const total = Object.values(distribution).reduce((a, b) => a + b, 0);
  const sum = Object.entries(distribution).reduce((s, [k, n]) => s + Number(k) * n, 0);

  res.json({
    items: items.map(publicReview),
    total,
    page,
    pages: Math.max(Math.ceil(total / limit), 1),
    summary: { average: total ? Math.round((sum / total) * 10) / 10 : 0, count: total, distribution },
    mine: mine ? publicReview(mine) : null,
  });
});

productReviews.post('/', requireAuth, async (req, res) => {
  if (req.user.role !== 'customer') throw httpError(403, 'Only customers can write reviews');
  if (!isId(req.params.id)) throw httpError(404, 'Product not found');
  const rating = Number(req.body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw httpError(400, 'Please choose a rating from 1 to 5 stars');
  const title = str(req.body.title, { max: 80, label: 'Title' });
  const body = str(req.body.body, { max: 1000, label: 'Review' });

  const product = await Product.findById(req.params.id).select('_id');
  if (!product) throw httpError(404, 'Product not found');
  const verified = Boolean(
    await Order.exists({ customer: req.user.id, 'items.product': product._id, status: { $ne: 'cancelled' } })
  );

  const existing = await Review.findOne({ product: product._id, user: req.user.id });
  let review;
  if (existing) {
    existing.set({ rating, title, body, verified });
    review = await existing.save();
  } else {
    try {
      review = await Review.create({ product: product._id, user: req.user.id, rating, title, body, verified });
    } catch (err) {
      if (err.code === 11000) throw httpError(409, 'You already reviewed this product. Refresh to edit it.');
      throw err;
    }
  }
  await updateProductRating(product._id);
  await review.populate('user', 'name');
  res.status(existing ? 200 : 201).json(publicReview(review));
});

reviewRoutes.delete('/:id', requireAuth, async (req, res) => {
  if (!isId(req.params.id)) throw httpError(404, 'Review not found');
  const review = await Review.findById(req.params.id);
  if (!review) throw httpError(404, 'Review not found');
  if (String(review.user) !== req.user.id && req.user.role !== 'admin') throw httpError(403, 'You can only delete your own review');
  await review.deleteOne();
  await updateProductRating(review.product);
  res.json({ message: 'Review deleted' });
});
