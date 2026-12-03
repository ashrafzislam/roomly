import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, index: true }, // demo catalogue key (seed upserts by slug)
    description: { type: String, default: '' },
    category: { type: String, default: 'General' },
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, default: 0, min: 0 },
    colors: [{ type: String }],
    sizes: [{ type: String }],
    image: { type: String, default: '' }, // thumbnail image URL
    modelUrl: { type: String, default: '' }, // .glb 3D model URL
    // AR copies of the model ("View in your room"): a plain .glb for Android Scene Viewer (no meshopt, no WebP)
    // and a .usdz for iPhone Quick Look. Made by tools/ar-models.mjs and tools/usdz-models.mjs.
    // Cleared when the seller changes modelUrl, so AR never shows an old model.
    arModelUrl: { type: String, default: '' },
    iosModelUrl: { type: String, default: '' },
    featured: { type: Boolean, default: false }, // shown on the home page (keep these models small)
    dimensions: { type: String, default: '' },
    // Structured size in cm, used by "Will it fit?" and Compare (filled from `dimensions` or the 3D model's bounding box)
    size: {
      w: { type: Number, min: 0 },
      d: { type: Number, min: 0 },
      h: { type: Number, min: 0 },
      source: { type: String, enum: ['text', 'model', 'seller'] }, // where the numbers came from
    }, // e.g. "85 × 77 × 107 cm (W × D × H)"
    // Optimised files served by the website itself (compressed .glb + studio photos rendered from it).
    // When set, the website uses these instead of image/modelUrl. Cleared if the seller changes image/modelUrl.
    media: {
      model: { type: String },
      photo: { type: String }, // 1200x1200
      thumb: { type: String }, // 600x600
      gallery: [{ _id: false, photo: String, thumb: String }], // extra angles
      credit: { type: String }, // where the 3D model comes from, e.g. "Poly Haven (CC0)"
    },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Kept up to date from the reviews (routes/reviews.js updateProductRating)
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

productSchema.index({ category: 1, price: 1 });
productSchema.index({ ratingAvg: -1, ratingCount: -1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ featured: -1, createdAt: -1 });
productSchema.index({ price: 1 });
productSchema.index({ stock: 1 });
productSchema.index({ colors: 1 });

export default mongoose.model('Product', productSchema);
