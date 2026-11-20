import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { connectDB } from './db.js';
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import orderRoutes from './routes/orders.js';
import chatRoutes from './routes/chat.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));

// Public shop settings (delivery charges, bKash/Nagad numbers) so the website shows the real values from .env
app.get('/api/shop', (req, res) =>
  res.json({
    name: process.env.SHOP_NAME || 'Showroom3D',
    deliveryDhaka: Number(process.env.DELIVERY_DHAKA || 70),
    deliveryOutside: Number(process.env.DELIVERY_OUTSIDE || 130),
    bkash: process.env.BKASH_NUMBER || '01XXXXXXXXX',
    nagad: process.env.NAGAD_NUMBER || '01XXXXXXXXX',
  })
);
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/chat', chatRoutes);

app.use((req, res) => res.status(404).json({ message: 'Route not found' }));

// Any error thrown in a route ends up here (Express 5 also catches async errors),
// so one bad request can never crash the whole server.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.name === 'CastError') return res.status(404).json({ message: 'Not found' });
  if (err.name === 'ValidationError') return res.status(400).json({ message: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON' });
  console.error(err);
  res.status(500).json({ message: 'Server error, please try again' });
});

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing in server/.env');
  process.exit(1);
}

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`)))
  .catch((err) => {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  });
