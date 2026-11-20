// Adds a demo seller, a demo customer and sample 3D products.
// Run with: npm run seed   (WARNING: clears existing products and orders)
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDB } from './db.js';
import User from './models/User.js';
import Product from './models/Product.js';
import Order from './models/Order.js';
import { sample, remoteModel, remoteThumb, slugify } from './sampleProducts.js';

async function run() {
  await connectDB();

  // Safety: never wipe real customers' orders. Only orders from the demo customer may be cleared.
  const demoCustomer = await User.findOne({ email: 'customer@demo.com' });
  const realOrders = await Order.countDocuments(demoCustomer ? { customer: { $ne: demoCustomer._id } } : {});
  if (realOrders > 0 && !process.argv.includes('--force')) {
    console.error(`Stopped: ${realOrders} order(s) from real customers exist. Back them up, then run with --force.`);
    process.exit(1);
  }
  await Promise.all([Product.deleteMany({}), Order.deleteMany({})]);

  const password = await bcrypt.hash('123456', 10);
  const seller =
    (await User.findOne({ email: 'seller@demo.com' })) ||
    (await User.create({ name: 'Demo Seller', email: 'seller@demo.com', phone: '01700000000', password, role: 'seller' }));
  await User.findOne({ email: 'customer@demo.com' }) ||
    (await User.create({ name: 'Demo Customer', email: 'customer@demo.com', phone: '01800000000', password, role: 'customer' }));

  await Product.insertMany(
    sample.map(({ key, ...p }) => {
      const slug = slugify(p.name);
      return {
        ...p,
        // original Khronos files (kept so older builds of the site keep working)
        modelUrl: remoteModel(key),
        image: remoteThumb(key),
        // optimised copies in client/public, made by /tools (npm run models / npm run renders)
        media: { model: `/models/${slug}.glb`, photo: `/products/${slug}.webp`, thumb: `/products/${slug}-600.webp` },
        seller: seller._id,
      };
    })
  );

  console.log(`Added ${sample.length} products.`);
  console.log('Seller login:   seller@demo.com / 123456');
  console.log('Customer login: customer@demo.com / 123456');
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
