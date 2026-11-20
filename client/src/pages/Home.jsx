import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import ProductCard from '../components/ProductCard.jsx';

const HeroScene = lazy(() => import('../components/HeroScene.jsx'));

export default function Home() {
  const [products, setProducts] = useState([]);

  useEffect(() => {
    api('/products').then((p) => setProducts(p.slice(0, 4))).catch(() => {});
  }, []);

  return (
    <div>
      <section className="hero">
        <div className="hero-text">
          <span className="pill">New · Shop in 3D</span>
          <h1>
            See it in <span className="grad">3D</span> before you buy.
          </h1>
          <p className="bn">কেনার আগে পণ্যটি ঘুরিয়ে দেখুন — নিজের ঘরেও।</p>
          <p className="muted">
            Rotate every product 360°, view it in your room with AR, chat with our Bangla/English
            assistant, and pay with bKash, Nagad or cash on delivery.
          </p>
          <div className="hero-actions">
            <Link to="/shop" className="btn">Start shopping</Link>
            <Link to="/register?role=seller" className="btn ghost">Sell on Showroom3D</Link>
          </div>
        </div>
        <div className="hero-canvas">
          <Suspense fallback={null}>
            <HeroScene />
          </Suspense>
        </div>
      </section>

      <section className="features">
        <div className="card feature"><b>🔄 360° 3D view</b><p>Drag to rotate, scroll to zoom.</p></div>
        <div className="card feature"><b>📱 View in your room</b><p>AR on Android and iPhone.</p></div>
        <div className="card feature"><b>💬 Bangla AI chat</b><p>Instant answers, day and night.</p></div>
        <div className="card feature"><b>💳 bKash · Nagad · COD</b><p>Pay the way you like.</p></div>
      </section>

      {products.length > 0 && (
        <section className="page">
          <div className="row-between">
            <h2>New arrivals</h2>
            <Link to="/shop">View all →</Link>
          </div>
          <div className="grid">
            {products.map((p) => <ProductCard key={p._id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
