import dns from 'node:dns';
import mongoose from 'mongoose';

// One connection per process. On Vercel a warm function instance is reused between requests,
// so we keep the connection (and an in-progress connect) on globalThis instead of reconnecting.
const cache = (globalThis.__mongoose ??= { promise: null });

async function connect(uri) {
  const options = { serverSelectionTimeoutMS: 10000 };
  try {
    await mongoose.connect(uri, options);
  } catch (err) {
    // Only for the owner's Windows PC: Node's DNS resolver there can point at 127.0.0.1 and fail
    // to look up the mongodb+srv record ("querySrv ECONNREFUSED"). Retry once with public DNS.
    // Never on Vercel, where DNS works normally.
    if (process.env.VERCEL || !uri.startsWith('mongodb+srv://') || !/querySrv/.test(err.message)) throw err;
    console.warn('SRV DNS lookup failed, retrying with public DNS (1.1.1.1, 8.8.8.8)...');
    dns.setServers(['1.1.1.1', '8.8.8.8']);
    await mongoose.connect(uri, options);
  }
  console.log('MongoDB connected');
  return mongoose.connection;
}

export async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI is missing. Copy server/.env.example to server/.env and fill it in.');
  }
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  cache.promise ??= connect(uri).catch((err) => {
    cache.promise = null; // let the next request try again
    throw err;
  });
  return cache.promise;
}
