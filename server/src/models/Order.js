import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: String,
    price: Number,
    quantity: { type: Number, min: 1, default: 1 },
    color: String,
    size: String,
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: [orderItemSchema],
    shipping: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
      address: { type: String, required: true },
      division: { type: String, default: '' },
      district: { type: String, default: '' },
      note: { type: String, default: '' }, // e.g. "call before coming"
      // delivery zone, worked out on the server from the district (Dhaka district = inside Dhaka)
      area: { type: String, enum: ['inside_dhaka', 'outside_dhaka'], default: 'inside_dhaka' },
    },
    payment: {
      method: { type: String, enum: ['cod', 'bkash', 'nagad'], default: 'cod' },
      transactionId: { type: String, default: '' },
      status: { type: String, enum: ['unpaid', 'pending_verification', 'paid'], default: 'unpaid' },
    },
    subtotal: Number,
    deliveryCharge: Number,
    total: Number,
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'],
      default: 'pending',
    },
    // every status change with its time, for the customer's order timeline
    history: [{ _id: false, status: String, at: { type: Date, default: Date.now } }],
  },
  { timestamps: true }
);

orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ 'items.product': 1, createdAt: -1 });

export default mongoose.model('Order', orderSchema);
