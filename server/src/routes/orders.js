import { Router } from 'express';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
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
router.get('/seller', requireAuth, requireSeller, async (req, res) => {
  const ids = await sellerProductIds(req.user.id);
  const orders = await Order.find({ 'items.product': { $in: ids } })
    .populate('customer', 'name email phone')
    .sort({ createdAt: -1 });
  res.json(orders);
});

// GET /api/orders/stats  (seller dashboard numbers)
router.get('/stats', requireAuth, requireSeller, async (req, res) => {
  const myProducts = await Product.find({ seller: req.user.id });
  const ids = myProducts.map((p) => p._id);
  const orders = await Order.find({ 'items.product': { $in: ids }, status: { $ne: 'cancelled' } });
  // Count only this seller's items (an order can contain products from other sellers)
  const mine = new Set(ids.map(String));
  const revenue = orders.reduce(
    (sum, o) => sum + o.items.filter((i) => mine.has(String(i.product))).reduce((s, i) => s + i.price * i.quantity, 0),
    0
  );
  res.json({
    products: myProducts.length,
    lowStock: myProducts.filter((p) => p.stock <= 3).length,
    orders: orders.length,
    pending: orders.filter((o) => o.status === 'pending').length,
    revenue,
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
