import { Router } from 'express';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import Review from '../models/Review.js';
import { requireAuth, requireSeller } from '../middleware/auth.js';
import { isId, str, httpError } from '../validate.js';
import { DIVISIONS, areaOf, isBdMobile, normalizePhone } from '../bd-locations.js';

const router = Router();

function deliveryCharge(area) {
  return area === 'outside_dhaka'
    ? Number(process.env.DELIVERY_OUTSIDE || 130)
    : Number(process.env.DELIVERY_DHAKA || 70);
}

// Allowed status changes. Cancelling (also after shipping, e.g. the parcel came back) returns the stock.
export const TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

// Checks the delivery form. Returns clean values or throws a 400 with a message the customer can act on.
function cleanShipping(s = {}) {
  if (typeof s !== 'object' || Array.isArray(s)) throw httpError(400, 'Delivery details are missing');
  const name = str(s.name, { max: 80, label: 'Name', required: true });
  if (name.length < 2) throw httpError(400, 'Please enter your full name');
  if (!isBdMobile(s.phone)) throw httpError(400, 'Enter a valid Bangladeshi mobile number, e.g. 01712345678');
  const address = str(s.address, { max: 300, label: 'Address', required: true });
  if (address.length < 8) throw httpError(400, 'Please enter your full address (house, road, area)');
  const note = str(s.note, { max: 300, label: 'Note' });

  let division = str(s.division, { max: 40, label: 'Division' });
  let district = str(s.district, { max: 40, label: 'District' });
  let area;
  if (division || district) {
    if (!DIVISIONS[division]) throw httpError(400, 'Please choose your division');
    if (!DIVISIONS[division].includes(district)) throw httpError(400, 'Please choose your district');
    area = areaOf(district);
  } else {
    // older app versions sent only the area
    area = s.area === 'outside_dhaka' ? 'outside_dhaka' : 'inside_dhaka';
    division = ''; district = '';
  }
  return { name, phone: normalizePhone(s.phone), address, note, division, district, area };
}

// POST /api/orders  (customer places an order)
router.post('/', requireAuth, async (req, res) => {
  const { items, payment } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) throw httpError(400, 'Cart is empty');
  if (items.length > 50) throw httpError(400, 'Too many items in one order');
  const shipping = cleanShipping(req.body.shipping);

  const method = payment?.method || 'cod';
  if (!['cod', 'bkash', 'nagad'].includes(method)) throw httpError(400, 'Invalid payment method');
  let transactionId = '';
  if (method !== 'cod') {
    transactionId = str(payment?.transactionId, { max: 40, label: 'Transaction ID' }).toUpperCase();
    if (!/^[A-Z0-9]{6,20}$/.test(transactionId)) {
      throw httpError(400, 'Please enter the bKash/Nagad transaction ID (TrxID): 6-20 letters and numbers');
    }
  }

  // Use prices from the database, never from the browser
  const orderItems = [];
  const qtyByProduct = new Map(); // same product in two colors/sizes counts together
  let subtotal = 0;
  for (const item of items) {
    if (!isId(item?.productId)) throw httpError(400, 'A product in your cart no longer exists');
    const product = await Product.findById(item.productId);
    if (!product) throw httpError(400, 'A product in your cart no longer exists');
    const qty = Math.min(Math.max(1, Math.floor(Number(item.quantity)) || 1), 99);
    const id = product._id.toString();
    const totalQty = (qtyByProduct.get(id)?.qty || 0) + qty;
    if (product.stock < totalQty) throw httpError(400, `Only ${product.stock} left of ${product.name}`);
    qtyByProduct.set(id, { qty: totalQty, name: product.name });
    // color/size must be one the product offers
    const color = product.colors?.includes(item.color) ? item.color : undefined;
    const size = product.sizes?.includes(item.size) ? item.size : undefined;
    orderItems.push({ product: product._id, name: product.name, price: product.price, quantity: qty, color, size });
    subtotal += product.price * qty;
  }

  // Reduce stock safely: only if enough is still left (two customers may order at the same time)
  const reduced = [];
  for (const [id, { qty, name }] of qtyByProduct) {
    const r = await Product.updateOne({ _id: id, stock: { $gte: qty } }, { $inc: { stock: -qty } });
    if (r.modifiedCount === 0) {
      for (const [doneId, doneQty] of reduced) await Product.updateOne({ _id: doneId }, { $inc: { stock: doneQty } });
      throw httpError(400, `Sorry, ${name} just went out of stock`);
    }
    reduced.push([id, qty]);
  }

  const charge = deliveryCharge(shipping.area);
  let order;
  try {
    order = await Order.create({
      customer: req.user.id,
      items: orderItems,
      shipping,
      payment: { method, transactionId, status: method === 'cod' ? 'unpaid' : 'pending_verification' },
      subtotal,
      deliveryCharge: charge,
      total: subtotal + charge,
      history: [{ status: 'pending' }],
    });
  } catch (err) {
    // Order could not be saved: give the stock back
    for (const [id, qty] of reduced) await Product.updateOne({ _id: id }, { $inc: { stock: qty } });
    throw err;
  }
  // remember the address for next time (not the note)
  const { name, phone, division, district, address } = shipping;
  if (district) await User.updateOne({ _id: req.user.id }, { lastAddress: { name, phone, division, district, address } });
  res.status(201).json(order);
});

// GET /api/orders/my  (customer's own orders)
router.get('/my', requireAuth, async (req, res) => {
  res.json(await Order.find({ customer: req.user.id }).sort({ createdAt: -1 }).limit(100));
});

const sellerProductIds = async (sellerId) => (await Product.find({ seller: sellerId }).select('_id')).map((p) => p._id);

// GET /api/orders/seller  (orders that contain this seller's products)
// Only the seller's own lines are sent (an order can also contain other sellers' products).
router.get('/seller', requireAuth, requireSeller, async (req, res) => {
  const ids = await sellerProductIds(req.user.id);
  const mine = new Set(ids.map(String));
  const orders = await Order.find({ 'items.product': { $in: ids } })
    .populate('customer', 'name email phone')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();
  res.json(orders.map((o) => {
    const own = o.items.filter((i) => mine.has(String(i.product)));
    return { ...o, items: own, otherItems: o.items.length - own.length, sellerSubtotal: own.reduce((s, i) => s + i.price * i.quantity, 0) };
  }));
});

// Date as YYYY-MM-DD in Bangladesh time
const dhakaDay = (d) => new Date(new Date(d).getTime() + 6 * 3600 * 1000).toISOString().slice(0, 10);

// GET /api/orders/stats  (seller dashboard: KPIs, last 30 days, top sellers, recent reviews)
router.get('/stats', requireAuth, requireSeller, async (req, res) => {
  const myProducts = await Product.find({ seller: req.user.id }).select('name stock price ratingAvg ratingCount media.thumb image').lean();
  const ids = myProducts.map((p) => p._id);
  const mine = new Set(ids.map(String));
  const orders = await Order.find({ 'items.product': { $in: ids } }).select('items status createdAt history').lean();
  const ownValue = (o) => o.items.filter((i) => mine.has(String(i.product))).reduce((s, i) => s + i.price * i.quantity, 0);

  const live = orders.filter((o) => o.status !== 'cancelled');
  const delivered = orders.filter((o) => o.status === 'delivered');
  const deliveredAt = (o) => o.history?.find((h) => h.status === 'delivered')?.at || o.createdAt;

  // last 30 days, oldest first: revenue (delivered that day) and sales (orders placed that day)
  const days = [];
  const today = Date.now();
  for (let i = 29; i >= 0; i--) days.push({ day: dhakaDay(today - i * 86400000), revenue: 0, sales: 0, orders: 0 });
  const byDay = new Map(days.map((d) => [d.day, d]));
  for (const o of delivered) { const d = byDay.get(dhakaDay(deliveredAt(o))); if (d) d.revenue += ownValue(o); }
  for (const o of live) { const d = byDay.get(dhakaDay(o.createdAt)); if (d) { d.sales += ownValue(o); d.orders += 1; } }

  // best sellers by quantity (not cancelled)
  const sold = new Map();
  for (const o of live) for (const i of o.items) {
    if (!mine.has(String(i.product))) continue;
    const row = sold.get(String(i.product)) || { qty: 0, revenue: 0 };
    row.qty += i.quantity; row.revenue += i.price * i.quantity;
    sold.set(String(i.product), row);
  }
  const byId = new Map(myProducts.map((p) => [String(p._id), p]));
  const topProducts = [...sold.entries()]
    .sort((a, b) => b[1].qty - a[1].qty)
    .slice(0, 5)
    .map(([id, r]) => ({ _id: id, name: byId.get(id)?.name || 'Deleted product', thumb: byId.get(id)?.media?.thumb || byId.get(id)?.image || '', ...r }));

  const rated = myProducts.filter((p) => p.ratingCount > 0);
  const ratingCount = rated.reduce((s, p) => s + p.ratingCount, 0);
  const recentReviews = await Review.find({ product: { $in: ids } })
    .sort({ createdAt: -1 }).limit(5)
    .populate('product', 'name').populate('user', 'name').lean();

  res.json({
    revenue: delivered.reduce((s, o) => s + ownValue(o), 0),
    sales: live.reduce((s, o) => s + ownValue(o), 0),
    orders: live.length,
    pending: orders.filter((o) => o.status === 'pending').length,
    products: myProducts.length,
    lowStock: myProducts.filter((p) => p.stock <= 3).length,
    outOfStock: myProducts.filter((p) => p.stock <= 0).length,
    avgRating: ratingCount ? Math.round((rated.reduce((s, p) => s + p.ratingAvg * p.ratingCount, 0) / ratingCount) * 10) / 10 : null,
    ratingCount,
    days,
    topProducts,
    recentReviews: recentReviews.map((r) => ({
      _id: r._id, rating: r.rating, title: r.title, body: r.body, verified: r.verified, createdAt: r.createdAt,
      product: r.product ? { _id: r.product._id, name: r.product.name } : null,
      user: r.user?.name ? r.user.name.split(' ')[0] : 'Customer',
    })),
  });
});

// GET /api/orders/:id  (the customer who placed it, or a seller whose products are in it)
router.get('/:id', requireAuth, async (req, res) => {
  if (!isId(req.params.id)) throw httpError(404, 'Order not found');
  const order = await Order.findById(req.params.id);
  if (!order) throw httpError(404, 'Order not found');
  if (String(order.customer) !== req.user.id) {
    const mine = req.user.role === 'seller' && (await Product.exists({ seller: req.user.id, _id: { $in: order.items.map((i) => i.product) } }));
    if (!mine) throw httpError(404, 'Order not found'); // don't reveal that the order exists
  }
  res.json(order);
});

// PATCH /api/orders/:id/status  (seller updates order / payment status)
router.patch('/:id/status', requireAuth, requireSeller, async (req, res) => {
  const { status, paymentStatus } = req.body || {};
  if (status !== undefined && !Object.hasOwn(TRANSITIONS, status)) throw httpError(400, 'Invalid order status');
  if (paymentStatus !== undefined && !Order.schema.path('payment.status').enumValues.includes(paymentStatus)) {
    throw httpError(400, 'Invalid payment status');
  }
  if (!isId(req.params.id)) throw httpError(404, 'Order not found');
  const order = await Order.findById(req.params.id);
  if (!order) throw httpError(404, 'Order not found');

  const mine = new Set((await sellerProductIds(req.user.id)).map(String));
  if (!order.items.some((i) => mine.has(i.product.toString()))) throw httpError(403, 'Not your order');

  if (status && status !== order.status) {
    if (!TRANSITIONS[order.status].includes(status)) {
      throw httpError(400, order.status === 'cancelled'
        ? 'A cancelled order cannot be reopened. Ask the customer to order again.'
        : `An order that is ${order.status} cannot be changed to ${status}.`);
    }
    // claim the change atomically, so two clicks can't return the stock twice
    const claimed = await Order.updateOne({ _id: order._id, status: order.status }, { status, $push: { history: { status, at: new Date() } } });
    if (claimed.modifiedCount === 0) throw httpError(409, 'This order was just changed. Refresh and try again.');
    if (status === 'cancelled') {
      for (const item of order.items) await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } });
    }
  }
  if (paymentStatus) await Order.updateOne({ _id: order._id }, { 'payment.status': paymentStatus });
  res.json(await Order.findById(order._id).populate('customer', 'name email phone'));
});

export default router;
