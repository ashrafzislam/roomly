import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Sends /api requests to the Express server (API_URL lets tests point at another port)
    proxy: { '/api': process.env.API_URL || 'http://localhost:5000' },
  },
  build: {
    // three.js alone is ~720 kB minified (model-viewer imports all of it), so it can't be split
    // further. It is lazy-loaded only when a 3D view is shown; the main bundle is ~300 kB.
    chunkSizeWarningLimit: 800,
  },
});
