import dns from 'node:dns';
import mongoose from 'mongoose';

export async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGO_URI is missing. Copy server/.env.example to server/.env and fill it in.');
    process.exit(1);
  }
  try {
    await mongoose.connect(uri);
  } catch (err) {
    // On some Windows setups Node's DNS resolver points at 127.0.0.1 and can't look up the
    // mongodb+srv record (error: "querySrv ECONNREFUSED"). Retry once using public DNS servers.
    if (!uri.startsWith('mongodb+srv://') || !/querySrv/.test(err.message)) throw err;
    console.warn('SRV DNS lookup failed, retrying with public DNS (1.1.1.1, 8.8.8.8)...');
    dns.setServers(['1.1.1.1', '8.8.8.8']);
    await mongoose.connect(uri);
  }
  console.log('MongoDB connected');
}
