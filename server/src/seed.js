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
// Most screenshots are .jpg; a few models only ship a .png
const PNG_THUMBS = new Set(['DamagedHelmet']);
const THUMB = (name) =>
  `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/${name}/screenshot/screenshot.${PNG_THUMBS.has(name) ? 'png' : 'jpg'}`;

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
    featured: true,
    key: 'SheenChair',
  },
  {
    name: 'Glam Velvet Sofa',
    category: 'Furniture',
    price: 42000,
    stock: 2,
    colors: ['Champagne', 'Navy'],
    description: '3-seater velvet sofa with gold-finish legs.',
    featured: true,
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
    featured: true,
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
  {
    name: 'Walnut Leather Sofa',
    category: 'Furniture',
    price: 38500,
    stock: 3,
    colors: ['Cognac', 'Espresso'],
    description: 'Two-seater sofa in soft full-grain leather with a solid walnut frame. Firm foam cushions that keep their shape.',
    key: 'SheenWoodLeatherSofa',
  },
  {
    name: 'Royal Damask Armchair',
    category: 'Furniture',
    price: 18900,
    stock: 4,
    colors: ['Purple Gold'],
    description: 'Classic carved armchair upholstered in purple and gold damask fabric. A statement piece for a drawing room.',
    featured: true,
    key: 'ChairDamaskPurplegold',
  },
  {
    name: 'Silk Floor Pouf',
    category: 'Furniture',
    price: 4200,
    stock: 10,
    colors: ['Rose', 'Ivory'],
    description: 'Round floor pouf with a shiny silk-look cover. Use it as extra seating or a footrest. 45 cm wide.',
    key: 'SpecularSilkPouf',
  },
  {
    name: 'Industrial Barn Lamp',
    category: 'Lighting',
    price: 3600,
    stock: 8,
    colors: ['Brushed Steel'],
    description: 'Wall-mounted barn lamp in brushed metal. Fits an E27 bulb. Great for porches, cafés and kitchens.',
    key: 'AnisotropyBarnLamp',
  },
  {
    name: 'Iridescent Table Lamp',
    category: 'Lighting',
    price: 2900,
    stock: 6,
    colors: ['Rainbow'],
    description: 'Table lamp with a colour-shifting iridescent shade that glows differently from every angle.',
    key: 'IridescenceLamp',
  },
  {
    name: 'Vintage Street Lantern',
    category: 'Lighting',
    price: 1450,
    stock: 15,
    colors: ['Antique Black'],
    description: 'Old-style street lantern for gardens, balconies and rooftop décor. Weather-resistant metal body.',
    key: 'Lantern',
  },
  {
    name: 'Antique Field Camera',
    category: 'Collectibles',
    price: 12500,
    stock: 2,
    colors: ['Brass & Wood'],
    description: 'Decorative replica of a 19th-century wooden field camera on a tripod, with brass fittings. Display piece only.',
    key: 'AntiqueCamera',
  },
  {
    name: 'Concept Car Scale Model',
    category: 'Collectibles',
    price: 7500,
    stock: 5,
    colors: ['Silver'],
    description: 'Detailed display model of a futuristic concept car. Comes with a dust-proof acrylic case.',
    key: 'CarConcept',
  },
  {
    name: 'Sci-Fi Helmet Replica',
    category: 'Collectibles',
    price: 5500,
    stock: 4,
    colors: ['Battle-worn Grey'],
    description: 'Life-size battle-worn sci-fi helmet replica with a weathered finish. For display and cosplay.',
    key: 'DamagedHelmet',
  },
  {
    name: 'Kids Classic Toy Car',
    category: 'Toys',
    price: 850,
    stock: 25,
    colors: ['Red'],
    description: 'Classic toy car with rolling wheels and smooth edges. Safe for kids aged 3 and up.',
    key: 'ToyCar',
  },
  {
    name: 'Glass Vase with Flowers',
    category: 'Home Decor',
    price: 1650,
    stock: 12,
    colors: ['Clear'],
    description: 'Clear glass vase with a lifelike artificial flower bouquet. No watering needed.',
    key: 'GlassVaseFlowers',
  },
  {
    name: 'Hurricane Candle Holder',
    category: 'Home Decor',
    price: 1200,
    stock: 14,
    colors: ['Clear'],
    description: 'Tall glass hurricane holder that protects the flame from wind. Fits pillar candles up to 7 cm wide.',
    key: 'GlassHurricaneCandleHolder',
  },
  {
    name: 'Indoor Potted Plant',
    category: 'Home Decor',
    price: 1100,
    stock: 20,
    colors: ['Green'],
    description: 'Low-maintenance indoor plant in a ceramic pot. Brightens up desks, shelves and corners.',
    key: 'DiffuseTransmissionPlant',
  },
  {
    name: 'Iridescent Serving Dish',
    category: 'Kitchen',
    price: 980,
    stock: 18,
    colors: ['Pearl'],
    description: 'Shallow serving dish with a pearl-like iridescent glaze. Perfect for snacks, olives and dates.',
    key: 'IridescentDishWithOlives',
  },
  {
    name: 'Glass Door Display Fridge',
    category: 'Electronics',
    price: 65000,
    stock: 2,
    colors: ['White'],
    description: 'Commercial upright fridge with a glass door and LED lighting, for shops and cafés. About 350 litres.',
    key: 'CommercialRefrigerator',
  },
  {
    name: 'Leather Corset Top',
    category: 'Fashion',
    price: 2800,
    stock: 9,
    colors: ['Brown'],
    sizes: ['S', 'M', 'L'],
    description: 'Structured faux-leather corset top with lace-up detailing. Pair it with jeans or a skirt.',
    key: 'Corset',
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
