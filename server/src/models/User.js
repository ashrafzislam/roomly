import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    password: { type: String, required: true },
    // 'admin' can only be set directly in the database (moderates reviews); register only makes customers/sellers
    // last delivery address, to pre-fill the next checkout
    lastAddress: {
      name: String,
      phone: String,
      division: String,
      district: String,
      address: String,
    },
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }], // saved products (max 200)
    role: { type: String, enum: ['customer', 'seller', 'admin'], default: 'customer' },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
