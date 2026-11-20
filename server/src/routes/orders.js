import { Router } from 'express';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { requireAuth, requireSeller } from '../middleware/auth.js';

const router = Router();

function deliveryCharge(area) {
  return area === 'outside_dhaka'
    ? Number(process.env.DELIVERY_OUTSIDE || 130)
    : Number(process.env.DELIVERY_DHAKA || 70);
}

// POST /api/orders  (customer places an order)
router.post('/', requireAuth, async (req, res) => {
  try {
    const { items, shipping, payment } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Cart is empty' });
    }
    if (!shipping?.name || !shipping?.phone || !shipping?.address) {
      return res.status(400).json({ message: 'Name, phone and address are required' });
    }
    const method = payment?.method || 'cod';
    if (method !== 'cod' && !payment?.transactionId) {
      return res.status(400).json({ message: 'Please enter your bKash/Nagad transaction ID' });
    }

    if (!['cod', 'bkash', 'nagad'].includes(method)) {
      return res.status(400).json({ message: 'Invalid payment method' });
    }

    // Use prices from the database, never from the browser
    const orderItems = [];
    const qtyByProduct = new Map(); // same product in two colors/sizes counts together
    let subtotal = 0;
    for (const item of items) {
      const product = await Product.findById(item.productId).catch(() => null);
      if (!product) return res.status(400).json({ message: 'A product in your cart no longer exists' });
      const qty = Math.max(1, Math.floor(Number(item.quantity)) || 1);
      const id = product._id.toString();
      const totalQty = (qtyByProduct.get(id)?.qty || 0) + qty;
      if (product.stock < totalQty) {
        return res.status(400).json({ message: `Only ${product.stock} left of ${product.name}` });
      }
      qtyByProduct.set(id, { qty: totalQty, name: product.name });
      orderItems.push({
        product: product._id,
        name: product.name,
        price: product.price,
        quantity: qty,
        color: item.color ? String(item.color) : undefined,
        size: item.size ? String(item.size) : undefined,
      });
      subtotal += product.price * qty;
    }

    // Reduce stock safely: only if enough is still left (two customers may order at the same time)
    const reduced = [];
    for (const [id, { qty, name }] of qtyByProduct) {
      const r = await Product.updateOne({ _id: id, stock: { $gte: qty } }, { $inc: { stock: -qty } });
      if (r.modifiedCount === 0) {
        for (const [doneId, doneQty] of reduced) {
          await Product.updateOne({ _id: doneId }, { $inc: { stock: doneQty } });
        }
        return res.status(400).json({ message: `Sorry, ${name} just went out of stock` });
      }
      reduced.push([id, qty]);
    }

    const area = shipping.area === 'outside_dhaka' ? 'outside_dhaka' : 'inside_dhaka';
    const charge = deliveryCharge(area);
    let order;
    try {
      order = await Order.create({
        customer: req.user.id,
        items: orderItems,
        shipping: {
          name: String(shipping.name),
          phone: String(shipping.phone),
          address: String(shipping.address),
          area,
        },
        payment: {
          method,
          transactionId: method === 'cod' ? '' : String(payment.transactionId).trim(),
          status: method === 'cod' ? 'unpaid' : 'pending_verification',
        },
        subtotal,
        deliveryCharge: charge,
        total: subtotal + charge,
      });
    } catch (err) {
      // Order could not be saved: give the stock back
      for (const [id, qty] of reduced) await Product.updateOne({ _id: id }, { $inc: { stock: qty } });
      throw err;
    }
    res.status(201).json(order);
  } catch (err) {
    res.status(err.name === 'ValidationError' ? 400 : 500).json({ message: err.message });
  }
});

// GET /api/orders/my  (customer's own orders)
router.get('/my', requireAuth, async (req, res) => {
  res.json(await Order.find({ customer: req.user.id }).sort({ createdAt: -1 }));
});

// GET /api/orders/seller  (orders that contain this seller's products)
router.get('/seller', requireAuth, requireSeller, async (req, res) => {
  const myProducts = await Product.find({ seller: req.user.id }).select('_id');
  const ids = myProducts.map((p) => p._id);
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

// PATCH /api/orders/:id/status  (seller updates order / payment status)
router.patch('/:id/status', requireAuth, requireSeller, async (req, res) => {
  try {
    const { status, paymentStatus } = req.body;
    if (status && !Order.schema.path('status').enumValues.includes(status)) {
      return res.status(400).json({ message: 'Invalid order status' });
    }
    if (paymentStatus && !Order.schema.path('payment.status').enumValues.includes(paymentStatus)) {
      return res.status(400).json({ message: 'Invalid payment status' });
    }
    const order = await Order.findById(req.params.id).catch(() => null);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    // Stock was already returned when it was cancelled, so reopening would create stock out of nothing
    if (status && order.status === 'cancelled' && status !== 'cancelled') {
      return res.status(400).json({ message: 'A cancelled order cannot be reopened. Ask the customer to order again.' });
    }

    const myProducts = await Product.find({ seller: req.user.id }).select('_id');
    const mine = new Set(myProducts.map((p) => p._id.toString()));
    if (!order.items.some((i) => mine.has(i.product.toString()))) {
      return res.status(403).json({ message: 'Not your order' });
    }

    // Put stock back if an order is cancelled
    if (status === 'cancelled' && order.status !== 'cancelled') {
      for (const item of order.items) {
        await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } });
      }
    }
    if (status) order.status = status;
    if (paymentStatus) order.payment.status = paymentStatus;
    await order.save();
    res.json(order);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

export default router;
