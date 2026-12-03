// Demo data: a demo seller, a demo customer and the demo catalogue (catalog.js).
// Run with: npm run seed                 updates the demo products (safe to run again)
//           npm run seed:clean   also deletes the DEMO customer's test orders
//
// Safe by design:
//   - products are upserted by slug, so their ids (and links in carts/orders) stay the same between runs
//   - only the demo seller's products are touched; other sellers' products are never changed
//   - orders from real customers are never deleted
//   - a product is only added once its 3D model and photos are ready (media-manifest.json from /tools)
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { existsSync, readFileSync } from 'node:fs';
import { connectDB } from './db.js';
import User from './models/User.js';
import Product from './models/Product.js';
import Order from './models/Order.js';
import { catalog } from './catalog.js';

const MANIFEST = new URL('./media-manifest.json', import.meta.url);
const PHOTOS = new URL('../../client/public/products/', import.meta.url);

async function run() {
  await connectDB();
  const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};

  const password = await bcrypt.hash('123456', 10);
  const seller =
    (await User.findOne({ email: 'seller@demo.com' })) ||
    (await User.create({ name: 'Demo Seller', email: 'seller@demo.com', phone: '01700000000', password, role: 'seller' }));
  const customer =
    (await User.findOne({ email: 'customer@demo.com' })) ||
    (await User.create({ name: 'Demo Customer', email: 'customer@demo.com', phone: '01800000000', password, role: 'customer' }));

  if (process.argv.includes('--clean-orders')) {
    const { deletedCount } = await Order.deleteMany({ customer: customer._id });
    console.log(`Deleted ${deletedCount} test order(s) from the demo customer. Real customers' orders were kept.`);
  }

  const ready = catalog.filter((p) => {
    const m = manifest[p.slug];
    return m?.model && existsSync(new URL(`${p.slug}.webp`, PHOTOS)) && existsSync(new URL(`${p.slug}-2.webp`, PHOTOS));
  });

  const ops = ready.map((p) => {
    const m = manifest[p.slug];
    const photo = `/products/${p.slug}.webp`;
    const doc = {
      slug: p.slug,
      name: p.name,
      description: p.description,
      category: p.category,
      price: p.price,
      stock: p.stock,
      colors: p.colors,
      sizes: p.sizes,
      featured: p.featured,
      // m.dims is the model's bounding box in glTF axes [x, y, z] = [width, HEIGHT, depth] (Y is up)
      dimensions: m.dims ? `${m.dims[0]} × ${m.dims[2]} × ${m.dims[1]} cm (W × D × H)` : '',
      ...(m.dims ? { size: { w: m.dims[0], d: m.dims[2], h: m.dims[1], source: 'model' } } : {}),
      image: photo,
      modelUrl: m.model,
      arModelUrl: m.arModel || '',
      iosModelUrl: m.iosModel || '',
      media: {
        model: m.model,
        photo,
        thumb: `/products/${p.slug}-600.webp`,
        gallery: [{ photo: `/products/${p.slug}-2.webp`, thumb: `/products/${p.slug}-2-600.webp` }],
        credit: p.ph ? `Poly Haven (CC0) · polyhaven.com/a/${p.ph}` : 'Khronos glTF Sample Assets',
      },
      seller: seller._id,
    };
    return { updateOne: { filter: { slug: p.slug, seller: seller._id }, update: { $set: doc }, upsert: true } };
  });
  if (ops.length) await Product.bulkWrite(ops, { ordered: false });

  // Remove the demo seller's products that are no longer in the catalogue (e.g. the old Khronos demo items)
  const keep = ready.map((p) => p.slug);
  const { deletedCount } = await Product.deleteMany({ seller: seller._id, $or: [{ slug: { $nin: keep } }, { slug: { $exists: false } }] });

  const total = await Product.countDocuments();
  console.log(`Demo catalogue: ${ready.length}/${catalog.length} products ready and saved, ${deletedCount} old demo product(s) removed. Products in the shop: ${total}.`);
  console.log('Seller login:   seller@demo.com / 123456');
  console.log('Customer login: customer@demo.com / 123456');
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
