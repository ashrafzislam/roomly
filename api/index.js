// Vercel serverless function: every /api/* request is sent here (see vercel.json).
// Environment variables come from the Vercel project settings, not from server/.env.
import app from '../server/src/app.js';
import { connectDB } from '../server/src/db.js';

export default async function handler(req, res) {
  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ message: 'Server is not configured (JWT_SECRET missing)' });
  }
  try {
    // Reuses the cached connection when this function instance is still warm
    await connectDB();
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    return res.status(503).json({ message: 'Database is not reachable, please try again shortly' });
  }
  return app(req, res);
}
