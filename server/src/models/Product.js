import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    category: { type: String, default: 'General' },
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, default: 0, min: 0 },
    colors: [{ type: String }],
    sizes: [{ type: String }],
    image: { type: String, default: '' }, // thumbnail image URL
    modelUrl: { type: String, default: '' }, // .glb 3D model URL
    featured: { type: Boolean, default: false }, // shown on the home page (keep these models small)
    // Optimised files served by the website itself (compressed .glb + studio photos rendered from it).
    // When set, the website uses these instead of image/modelUrl. Cleared if the seller changes image/modelUrl.
    media: {
      model: { type: String },
      photo: { type: String }, // 1200x1200
      thumb: { type: String }, // 600x600
    },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model('Product', productSchema);
