import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    password: { type: String, required: true },
    // 'admin' can only be set directly in the database (moderates reviews); register only makes customers/sellers
    role: { type: String, enum: ['customer', 'seller', 'admin'], default: 'customer' },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
