import mongoose from 'mongoose';

// One review per customer per product. `verified` = the customer has an order containing this product.
const reviewSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: { validator: Number.isInteger, message: 'Rating must be a whole number from 1 to 5' },
    },
    title: { type: String, trim: true, maxlength: 80, default: '' },
    body: { type: String, trim: true, maxlength: 1000, default: '' },
    verified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

reviewSchema.index({ product: 1, user: 1 }, { unique: true });
reviewSchema.index({ product: 1, createdAt: -1 });
reviewSchema.index({ product: 1, rating: -1, createdAt: -1 });

export default mongoose.model('Review', reviewSchema);
