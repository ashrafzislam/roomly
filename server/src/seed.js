// Adds a demo seller, a demo customer and sample 3D products.
// Run with: npm run seed   (WARNING: clears existing products and orders)
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDB } from './db.js';
import User from './models/User.js';
import Product from './models/Product.js';
import Order from './models/Order.js';

const MODEL = (name) =>
  `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/${name}/glTF-Binary/${name}.glb`;
const THUMB = (name) =>
  `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/${name}/screenshot/screenshot.jpg`;

const sample = [
  {
    name: 'Urban Runner Sneaker',
    category: 'Footwear',
    price: 3450,
    stock: 12,
    colors: ['Beige', 'Midnight', 'Street'],
    sizes: ['40', '41', '42', '43', '44'],
    description: 'Lightweight everyday sneaker with a cushioned sole.',
    key: 'MaterialsVariantsShoe',
  },
  {
    name: 'Velvet Lounge Chair',
    category: 'Furniture',
    price: 14500,
    stock: 4,
    colors: ['Peach', 'Grey'],
    description: 'Soft velvet chair with solid wooden legs. Perfect for a reading corner.',
    key: 'SheenChair',
  },
  {
    name: 'Glam Velvet Sofa',
    category: 'Furniture',
    price: 42000,
    stock: 2,
    colors: ['Champagne', 'Navy'],
    description: '3-seater velvet sofa with gold-finish legs.',
    key: 'GlamVelvetSofa',
  },
  {
    name: 'Chronograph Steel Watch',
    category: 'Accessories',
    price: 6800,
    stock: 7,
    colors: ['Silver'],
    description: 'Stainless steel chronograph watch, water resistant.',
    key: 'ChronographWatch',
  },
  {
    name: 'Classic Sunglasses',
    category: 'Accessories',
    price: 1850,
    stock: 20,
    colors: ['Black'],
    description: 'UV400 protection with a lightweight frame.',
    key: 'SunglassesKhronos',
  },
  {
    name: 'Insulated Water Bottle',
    category: 'Lifestyle',
    price: 950,
    stock: 30,
    colors: ['Steel Blue'],
    description: 'Keeps drinks cold for 24 hours and hot for 12 hours. 750 ml.',
    key: 'WaterBottle',
  },
  {
    name: 'Retro Boom Box Speaker',
    category: 'Electronics',
    price: 5200,
    stock: 5,
    description: 'Bluetooth speaker with a retro boom box design and 10-hour battery.',
    key: 'BoomBox',
  },
];

async function run() {
  await connectDB();
  await Promise.all([Product.deleteMany({}), Order.deleteMany({})]);

  const password = await bcrypt.hash('123456', 10);
  const seller =
    (await User.findOne({ email: 'seller@demo.com' })) ||
    (await User.create({ name: 'Demo Seller', email: 'seller@demo.com', phone: '01700000000', password, role: 'seller' }));
  await User.findOne({ email: 'customer@demo.com' }) ||
    (await User.create({ name: 'Demo Customer', email: 'customer@demo.com', phone: '01800000000', password, role: 'customer' }));

  await Product.insertMany(
    sample.map(({ key, ...p }) => ({ ...p, modelUrl: MODEL(key), image: THUMB(key), seller: seller._id }))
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
