import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, taka } from '../api.js';
import ProductCard, { SkeletonCard } from '../components/ProductCard.jsx';
import ModelViewer from '../components/ModelViewer.jsx';
import { canHover } from '../lib3d.js';
import { categoryIcon } from '../categories.js';
import { CubeIcon } from '../components/Icons.jsx';

const HeroScene = lazy(() => import('../components/HeroScene.jsx'));

const STEPS = [
  { icon: '🔄', title: 'Browse in 3D', text: 'Rotate every product 360° and see it in your room with AR.' },
  { icon: '💬', title: 'Ask the AI', text: 'Get instant answers in Bangla, English or Banglish about price, stock and delivery.' },
  { icon: '💳', title: 'Pay your way', text: 'bKash, Nagad or cash on delivery, anywhere in Bangladesh.' },
];

// A featured product tile. On phones the model loads only after a tap, to save mobile data.
function FeaturedTile({ product }) {
  const [active, setActive] = useState(canHover);
  return (
    <div className="card featured-tile">
      <div className="featured-stage">
        {active ? (
          <ModelViewer
            src={product.modelUrl}
            poster={product.image}
            alt={product.name}
            loading="lazy"
            camera-controls
            auto-rotate
            disable-zoom
            interaction-prompt="none"
            touch-action="pan-y"
            shadow-intensity="1"
            style={{ width: '100%', height: '100%' }}
          />
        ) : (
          <button className="featured-poster" onClick={() => setActive(true)}>
            <img src={product.image} alt={product.name} loading="lazy" />
            <span className="btn small accent"><CubeIcon width={16} height={16} /> Tap to view in 3D</span>
          </button>
        )}
      </div>
      <div className="card-body row-between">
        <div>
          <small className="eyebrow">{product.category}</small>
          <h3>{product.name}</h3>
          <strong className="price">{taka(product.price)}</strong>
        </div>
        <Link to={`/product/${product._id}`} className="btn ghost small">View</Link>
      </div>
    </div>
  );
}

export default function Home() {
  const [products, setProducts] = useState(null);

  useEffect(() => {
    api('/products').then(setProducts).catch(() => setProducts([]));
  }, []);

  const { hero, featured, categories, newest } = useMemo(() => {
    const list = products || [];
    const with3D = list.filter((p) => p.modelUrl);
    const picked = with3D.filter((p) => p.featured);
    const feat = picked.length ? picked : with3D.slice(0, 4);
    const counts = {};
    for (const p of list) counts[p.category] = (counts[p.category] || 0) + 1;
    return {
      hero: feat[0],
      featured: feat.length > 1 ? feat.slice(1, 4) : feat,
      categories: Object.entries(counts).sort((a, b) => b[1] - a[1]),
      newest: list.slice(0, 4),
    };
  }, [products]);

  const loading = products === null;

  return (
    <div>
      <section className="hero">
        <div className="hero-bg" aria-hidden="true">
          <Suspense fallback={null}>
            <HeroScene />
          </Suspense>
        </div>
        <div className="hero-inner">
          <div className="hero-text">
            <span className="pill"><CubeIcon width={14} height={14} /> Shop in 3D · AR ready</span>
            <h1>
              See it in <span className="grad">3D</span> before you buy.
            </h1>
            <p className="bn lead">কেনার আগে পণ্যটি ঘুরিয়ে দেখুন, নিজের ঘরেও।</p>
            <p className="muted">
              Rotate every product 360°, view it in your room with AR, chat with our Bangla/English
              assistant, and pay with bKash, Nagad or cash on delivery.
            </p>
            <div className="actions">
              <Link to="/shop" className="btn lg">Start shopping</Link>
              <Link to="/register?role=seller" className="btn ghost lg">Sell on Showroom3D</Link>
            </div>
          </div>

          <div className="hero-product card">
            {hero ? (
              <>
                <ModelViewer
                  className="hero-model"
                  src={hero.modelUrl}
                  poster={hero.image}
                  alt={hero.name}
                  camera-controls
                  auto-rotate
                  auto-rotate-delay="0"
                  disable-zoom
                  interaction-prompt="none"
                  touch-action="pan-y"
                  shadow-intensity="1"
                  exposure="1.05"
                />
                <div className="hero-product-info">
                  <div>
                    <small className="eyebrow">Featured · {hero.category}</small>
                    <b>{hero.name}</b>
                    <span className="price">{taka(hero.price)}</span>
                  </div>
                  <Link to={`/product/${hero._id}`} className="btn small">View product</Link>
                </div>
              </>
            ) : (
              <div className="hero-model skeleton-block" />
            )}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Shop by category</h2>
          <Link to="/shop">All products →</Link>
        </div>
        <div className="category-grid">
          {loading
            ? Array.from({ length: 6 }, (_, i) => <div key={i} className="card category-card skeleton-block" />)
            : categories.map(([name, count]) => (
                <Link key={name} to={`/shop?category=${encodeURIComponent(name)}`} className="card category-card">
                  <span className="category-icon" aria-hidden="true">{categoryIcon(name)}</span>
                  <b>{name}</b>
                  <small className="muted">{count} {count === 1 ? 'item' : 'items'}</small>
                </Link>
              ))}
        </div>
      </section>

      {featured.length > 0 && (
        <section className="section">
          <div className="section-head">
            <div>
              <h2>Featured in 3D</h2>
              <p className="muted">Drag to rotate. Every product can be viewed in your room on your phone.</p>
            </div>
          </div>
          <div className="featured-grid">
            {featured.map((p) => <FeaturedTile key={p._id} product={p} />)}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head"><h2>How it works</h2></div>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="card step-card">
              <span className="step-num">{i + 1}</span>
              <span className="step-icon" aria-hidden="true">{s.icon}</span>
              <b>{s.title}</b>
              <p className="muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>New arrivals</h2>
          <Link to="/shop">View all →</Link>
        </div>
        <div className="grid">
          {loading
            ? Array.from({ length: 4 }, (_, i) => <SkeletonCard key={i} />)
            : newest.map((p) => <ProductCard key={p._id} product={p} />)}
        </div>
      </section>
    </div>
  );
}
