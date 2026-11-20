// Local development server: loads server/.env, connects to MongoDB and starts listening.
// (On Vercel, api/index.js uses the same app without app.listen.)
import 'dotenv/config';
import app from './app.js';
import { connectDB } from './db.js';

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
