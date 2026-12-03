import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, taka } from '../api.js';
import ProductCard, { SkeletonCard } from '../components/ProductCard.jsx';
import ModelViewer from '../components/ModelViewer.jsx';
import Reveal from '../components/Reveal.jsx';
import { CubeIcon } from '../components/Icons.jsx';
import { modelSrc, photoSrc, thumbSrc } from '../media.js';
import ProductImage from '../components/ProductImage.jsx';

// Category photos in public/images (Unsplash, see /credits). Unknown categories fall back to a product photo.
const CATEGORY_PHOTOS = new Set(['furniture', 'lighting', 'home-decor', 'kitchen', 'accessories', 'footwear', 'fashion', 'electronics', 'collectibles', 'toys', 'lifestyle']);
const PHOTO_ALIAS = { 'kitchen-dining': 'kitchen', 'fashion-accessories': 'accessories' };
const categorySlug = (c) => {
  const slug = c.toLowerCase().replace(/&/g, '').replace(/[^a-z0-9]+/g, '-');
  return PHOTO_ALIAS[slug] || slug;
};

const HeroScene = lazy(() => import('../components/HeroScene.jsx'));

// [desktop label, short label for phones]
const TRUST = [['Cash on delivery', 'COD'], ['bKash'], ['Nagad'], ['Delivery all over Bangladesh', 'All of BD']];
const MARQUEE = ['Rotate', 'Zoom', 'View in your room', 'Bangla AI chat'];
const STEPS = [
  { title: 'Browse in 3D', text: 'Rotate products 360° and zoom in on the details. Not sure? Ask the shop assistant in Bangla, English or Banglish.' },
  { title: 'View in your room', text: 'Tap “View in your room” on your phone to place the product on your floor with AR. Check the size with “Will it fit?”.' },
  { title: 'Order with COD or bKash', text: 'Pay cash on delivery, or with bKash or Nagad. Delivery to all 64 districts of Bangladesh.' },
];

function SectionLabel({ num, children }) {
  return (
    <p className="section-label">
      <span>{num}</span> — {children}
    </p>
  );
}

function FeaturedShowcase({ items }) {
  const [index, setIndex] = useState(0);
  const p = items[index];
  if (!p) return null;
  return (
    <div className="showcase">
      <div className="showcase-info">
        <small className="eyebrow">{p.category}</small>
        <h3 className="display-sm">{p.name}</h3>
        <p className="text-2">{p.description}</p>
        <p className="price big">{taka(p.price)}</p>
        <div className="actions">
          <Link to={`/product/${p._id}`} className="btn"><CubeIcon width={18} height={18} /> View in 3D</Link>
          <Link to="/shop" className="btn ghost">Browse all</Link>
        </div>
        {items.length > 1 && (
          <div className="showcase-picker" role="tablist" aria-label="Featured products">
            {items.map((item, i) => (
              <button
                key={item._id}
                role="tab"
                aria-selected={i === index}
                className={i === index ? 'active' : ''}
                onClick={() => setIndex(i)}
                title={item.name}
              >
                <ProductImage product={item} sizes="60px" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="showcase-stage">
        <ModelViewer
          key={p._id}
          src={modelSrc(p)}
          poster={photoSrc(p)}
          alt={p.name}
          loading="lazy"
          camera-controls
          auto-rotate
          auto-rotate-delay="0"
          disable-zoom
          interaction-prompt="none"
          touch-action="pan-y"
          shadow-intensity="1"
          exposure="1"
          style={{ width: '100%', height: '100%' }}
        />
        <span className="stage-hint">Drag to rotate</span>
      </div>
    </div>
  );
}

export default function Home() {
  // null = still loading
  const [products, setProducts] = useState(null); // newest 8
  const [featuredList, setFeaturedList] = useState([]);
  const [categoryList, setCategoryList] = useState(null);
  const [topRated, setTopRated] = useState([]);
  const [count3d, setCount3d] = useState(null);

  useEffect(() => {
    api('/products?page=1&limit=8').then((r) => setProducts(r.items)).catch(() => setProducts([]));
    api('/products?featured=1&page=1&limit=6').then((r) => setFeaturedList(r.items)).catch(() => {});
    api('/products/categories?counts=1').then(setCategoryList).catch(() => setCategoryList([]));
    // only products that really have reviews; the section stays hidden until there are some
    api('/products?sort=rating&minRating=1&page=1&limit=4').then((r) => setTopRated(r.items.filter((p) => p.ratingCount > 0))).catch(() => {});
    api('/products?has3d=1&page=1&limit=1').then((r) => setCount3d(r.total)).catch(() => {});
  }, []);

  const data = useMemo(() => {
    const list = products || [];
    const featured = featuredList.filter((p) => modelSrc(p));
    const total = (categoryList || []).reduce((n, c) => n + c.count, 0);
    return {
      featured: featured.length ? featured : list.filter((p) => modelSrc(p)).slice(0, 4),
      categories: (categoryList || []).map((c) => {
        const slug = categorySlug(c.name);
        return { ...c, photo: CATEGORY_PHOTOS.has(slug) ? slug : null, product: { media: { thumb: c.thumb, photo: c.thumb } } };
      }),
      newest: list.slice(0, 4),
      darkPicks: list.slice(4, 8),
      total,
      renders: featured.concat(list).slice(0, 4).map(thumbSrc),
    };
  }, [products, featuredList, categoryList]);

  const loading = products === null || categoryList === null;
  // only real, checkable facts (counts come from the database)
  const stats = [
    { value: loading || count3d === null ? '…' : String(count3d), label: count3d === data.total ? 'Products, all in 3D' : `of ${data.total} products in 3D` },
    { value: 'AR', label: 'View in your room' },
    { value: '64', label: 'Districts we deliver to' },
    { value: 'COD', label: 'bKash · Nagad · Cash' },
  ];

  return (
    <div className="home">
      {/* HERO */}
      <section className="hero">
        <div className="hero-panel">
          <div className="hero-bg" aria-hidden="true">
            <Suspense fallback={null}>
              <HeroScene />
            </Suspense>
          </div>
          <div className="hero-content">
            <p className="hero-kicker"><CubeIcon width={16} height={16} /> Roomly · 3D &amp; AR shopping · Bangladesh</p>
            <h1 className="hero-title">
              <span>See it in</span>
              <span>your <em>room</em></span>
              <span>before you buy</span>
            </h1>
            <p className="hero-sub">Rotate every product in 3D, place it on your floor with AR, then order with cash on delivery, bKash or Nagad.</p>
            <p className="bn hero-bn">কেনার আগে পণ্যটি ঘুরিয়ে দেখুন, নিজের ঘরেও।</p>
            <div className="actions">
              <Link to="/shop" className="btn light lg">Shop now</Link>
              <a href="#how" className="btn outline-light lg">See how AR works</a>
            </div>
          </div>
          <div className="hero-bottom">
            <a href="#categories" className="scroll-btn" aria-label="Scroll down">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
            </a>
            <span className="hero-line" aria-hidden="true" />
            <ul className="trust">
              {TRUST.map(([long, short]) => (
                <li key={long}>
                  {short ? <><span className="long-label">{long}</span><abbr className="short-label" title={long}>{short}</abbr></> : long}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 01 CATEGORIES */}
      <section className="section" id="categories">
        <Reveal className="section-head">
          <div>
            <SectionLabel num="01">Categories</SectionLabel>
            <h2 className="display-md">Shop by category</h2>
          </div>
          <Link to="/shop" className="link-arrow">All products →</Link>
        </Reveal>
        <div className="category-grid">
          {loading
            ? Array.from({ length: 8 }, (_, i) => <div key={i} className="category-card skeleton-block" />)
            : data.categories.map((c, i) => (
                <Reveal key={c.name} delay={(i % 4) * 60}>
                  <Link to={`/shop?category=${encodeURIComponent(c.name)}`} className="category-card">
                    {c.photo ? (
                      <img
                        src={`/images/${c.photo}-800.webp`}
                        srcSet={`/images/${c.photo}-800.webp 800w, /images/${c.photo}.webp 1600w`}
                        sizes="(max-width: 560px) 50vw, 25vw"
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      <ProductImage product={c.product} sizes="(max-width: 560px) 50vw, 25vw" alt="" loading="lazy" />
                    )}
                    <span className="category-meta">
                      <b>{c.name}</b>
                      <small>{c.count} {c.count === 1 ? 'item' : 'items'}</small>
                    </span>
                    <span className="category-arrow" aria-hidden="true">↗</span>
                  </Link>
                </Reveal>
              ))}
        </div>
      </section>

      {/* 02 FEATURED */}
      {data.featured.length > 0 && (
        <section className="section">
          <Reveal className="section-head">
            <div>
              <SectionLabel num="02">Featured in 3D</SectionLabel>
              <h2 className="display-md">Turn it around</h2>
            </div>
          </Reveal>
          <Reveal>
            <FeaturedShowcase items={data.featured} />
          </Reveal>
        </section>
      )}

      {/* STATS */}
      <section className="section">
        <div className="stats-grid">
          {stats.map((s, i) => (
            <Reveal key={s.label} className="stat-card" delay={i * 70}>
              <b className="stat-value">{s.value}</b>
              <span className="stat-label">{s.label}</span>
              {data.renders[i] && <img className="stat-render" src={data.renders[i]} alt="" loading="lazy" />}
            </Reveal>
          ))}
        </div>
      </section>

      {/* BLACK SECTION */}
      <section className="dark-section">
        <Reveal className="dark-inner">
          <h2 className="outline-title" aria-label="See it in 3D">
            <span className="outline">{'{SEE IT}'}</span> <span className="solid">in 3D</span>
          </h2>
        </Reveal>
        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">
            {[0, 1].map((copy) => (
              <div className="marquee-group" key={copy}>
                {MARQUEE.map((w) => (
                  <span key={w}>{w} <i>✦</i></span>
                ))}
              </div>
            ))}
          </div>
        </div>
        {data.darkPicks.length > 0 && (
          <div className="dark-inner">
            <div className="grid">
              {data.darkPicks.map((p, i) => (
                <Reveal key={p._id} delay={i * 70}>
                  <ProductCard product={p} />
                </Reveal>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 03 NEW ARRIVALS */}
      <section className="section">
        <Reveal className="section-head">
          <div>
            <SectionLabel num="03">New arrivals</SectionLabel>
            <h2 className="display-md">Just landed</h2>
          </div>
          <Link to="/shop" className="link-arrow">View all →</Link>
        </Reveal>
        <div className="grid">
          {loading
            ? Array.from({ length: 4 }, (_, i) => <SkeletonCard key={i} />)
            : data.newest.map((p, i) => (
                <Reveal key={p._id} delay={i * 70}>
                  <ProductCard product={p} />
                </Reveal>
              ))}
        </div>
      </section>

      {/* TOP RATED (only once customers have reviewed products) */}
      {topRated.length > 0 && (
        <section className="section">
          <Reveal className="section-head">
            <div>
              <SectionLabel num="★">Top rated</SectionLabel>
              <h2 className="display-md">Loved by customers</h2>
            </div>
            <Link to="/shop?sort=rating" className="link-arrow">All top rated →</Link>
          </Reveal>
          <div className="grid">
            {topRated.map((p, i) => (
              <Reveal key={p._id} delay={i * 70}>
                <ProductCard product={p} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* 04 HOW IT WORKS */}
      <section className="section how-section" id="how">
        <Reveal className="section-head">
          <div>
            <SectionLabel num="04">How it works</SectionLabel>
            <h2 className="display-md">Three easy steps</h2>
          </div>
        </Reveal>
        <div className="how">
          <Reveal className="how-photo">
            <img
              src="/images/home-decor-800.webp"
              srcSet="/images/home-decor-800.webp 800w, /images/home-decor.webp 1600w"
              sizes="(max-width: 860px) 100vw, 40vw"
              alt="White ceramic vase with tulips on a shelf"
              loading="lazy"
            />
            <span className="how-photo-tag bn">ঘরে বসেই কেনাকাটা</span>
          </Reveal>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} className="step-card" delay={i * 90}>
              <span className="step-num">{String(i + 1).padStart(2, '0')}</span>
              <b>{s.title}</b>
              <p className="text-2">{s.text}</p>
            </Reveal>
          ))}
        </ol>
        </div>
      </section>
    </div>
  );
}
