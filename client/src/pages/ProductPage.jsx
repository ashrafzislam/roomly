import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api, taka, getShop, SHOP_DEFAULTS } from '../api.js';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ModelViewer from '../components/ModelViewer.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { CubeIcon, ImageIcon } from '../components/Icons.jsx';
import { modelSrc, photoSrc } from '../media.js';

function ProductSkeleton() {
  return (
    <div className="page product-page" aria-busy="true">
      <div className="viewer card skeleton-block" />
      <div className="details">
        <div className="skeleton-line short" />
        <div className="skeleton-line tall" />
        <div className="skeleton-line half" />
        <div className="skeleton-line" />
        <div className="skeleton-line" />
      </div>
    </div>
  );
}

export default function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem, items } = useCart();
  const toast = useToast();
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [error, setError] = useState('');
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(1);
  const [view, setView] = useState('3d');
  const [shop, setShop] = useState(SHOP_DEFAULTS);

  useEffect(() => { getShop().then(setShop); }, []);

  useEffect(() => {
    setProduct(null);
    setRelated([]);
    setError('');
    setQty(1);
    api(`/products/${id}`)
      .then((p) => {
        setProduct(p);
        setColor(p.colors?.[0] || '');
        setSize(p.sizes?.[0] || '');
        setView(modelSrc(p) ? '3d' : 'photo');
        return api(`/products?${new URLSearchParams({ category: p.category })}`);
      })
      .then((list) => list && setRelated(list.filter((x) => x._id !== id).slice(0, 4)))
      .catch((e) => setError(e.message));
  }, [id]);

  // The mobile "Add to cart" bar is fixed at the bottom; this lets the chat button move above it
  useEffect(() => {
    document.body.classList.add('has-buy-bar');
    return () => document.body.classList.remove('has-buy-bar');
  }, []);

  if (error && !product) {
    return (
      <div className="page center">
        <h2>{error}</h2>
        <Link to="/shop" className="btn">Back to the shop</Link>
      </div>
    );
  }
  if (!product) return <ProductSkeleton />;

  const inStock = product.stock > 0;
  const inCart = items
    .filter((i) => i.productId === product._id)
    .reduce((s, i) => s + i.quantity, 0);

  function add(goToCart) {
    if (inCart + qty > product.stock) {
      toast(`Only ${product.stock} available, and ${inCart} already in your cart`, { type: 'error' });
      return;
    }
    addItem(product, { color, size, quantity: qty });
    if (goToCart) navigate('/cart');
    else toast(`${product.name} added to cart`, { action: { label: 'View cart', to: '/cart' } });
  }

  return (
    <>
      <div className="page">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link to="/shop">Shop</Link>
          <span aria-hidden="true">/</span>
          <Link to={`/shop?category=${encodeURIComponent(product.category)}`}>{product.category}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{product.name}</span>
        </nav>

        <div className="product-page">
          <div className="viewer card">
            {modelSrc(product) && (
              <div className="view-toggle" role="tablist" aria-label="Product view">
                <button role="tab" aria-selected={view === '3d'} className={view === '3d' ? 'active' : ''} onClick={() => setView('3d')}>
                  <CubeIcon width={16} height={16} /> 3D
                </button>
                <button role="tab" aria-selected={view === 'photo'} className={view === 'photo' ? 'active' : ''} onClick={() => setView('photo')}>
                  <ImageIcon width={16} height={16} /> Photo
                </button>
              </div>
            )}
            {view === '3d' && modelSrc(product) ? (
              <>
                <ModelViewer
                  src={modelSrc(product)}
                  poster={photoSrc(product)}
                  alt={product.name}
                  camera-controls
                  auto-rotate
                  ar
                  ar-modes="webxr scene-viewer quick-look"
                  shadow-intensity="1"
                  exposure="1"
                  touch-action="pan-y"
                  style={{ width: '100%', height: '100%' }}
                >
                  <button slot="ar-button" className="btn accent small ar-btn">📱 View in your room</button>
                </ModelViewer>
                <small className="hint">Drag to rotate · Pinch or scroll to zoom</small>
              </>
            ) : photoSrc(product) ? (
              <img src={photoSrc(product)} alt={product.name} />
            ) : (
              <div className="center muted">No photo yet</div>
            )}
          </div>

          <div className="details">
            <small className="eyebrow">{product.category}</small>
            <h1>{product.name}</h1>
            <p className="price big">{taka(product.price)}</p>
            <p className={inStock ? (product.stock <= 3 ? 'warn' : 'ok') : 'danger'}>
              {inStock ? (product.stock <= 3 ? `Only ${product.stock} left` : 'In stock') : 'Out of stock'}
            </p>
            {product.description && <p className="muted">{product.description}</p>}

            {product.colors?.length > 0 && (
              <div className="option">
                <b>Color <span className="muted">· {color}</span></b>
                <div className="chips">
                  {product.colors.map((c) => (
                    <button key={c} aria-pressed={c === color} className={`chip ${c === color ? 'active' : ''}`} onClick={() => setColor(c)}>{c}</button>
                  ))}
                </div>
              </div>
            )}
            {product.sizes?.length > 0 && (
              <div className="option">
                <b>Size <span className="muted">· {size}</span></b>
                <div className="chips">
                  {product.sizes.map((s) => (
                    <button key={s} aria-pressed={s === size} className={`chip ${s === size ? 'active' : ''}`} onClick={() => setSize(s)}>{s}</button>
                  ))}
                </div>
              </div>
            )}

            {inStock && (
              <>
                <div className="option">
                  <b>Quantity</b>
                  <div className="qty">
                    <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Decrease quantity">−</button>
                    <span aria-live="polite">{qty}</span>
                    <button onClick={() => setQty(Math.min(product.stock, qty + 1))} aria-label="Increase quantity">+</button>
                    <small className="muted">{product.stock} available</small>
                  </div>
                </div>
                <div className="actions desktop-only">
                  <button className="btn lg" onClick={() => add(true)}>Buy now</button>
                  <button className="btn ghost lg" onClick={() => add(false)}>Add to cart</button>
                </div>
              </>
            )}

            <ul className="info-list">
              <li>🚚 Delivery: {taka(shop.deliveryDhaka)} inside Dhaka · {taka(shop.deliveryOutside)} outside Dhaka</li>
              <li>💳 bKash · Nagad · Cash on delivery</li>
              <li>💬 Questions? Ask the shop assistant (bottom right)</li>
            </ul>
          </div>
        </div>

        {related.length > 0 && (
          <section className="related">
            <div className="section-head"><h2>You may also like</h2></div>
            <div className="grid">
              {related.map((p) => <ProductCard key={p._id} product={p} />)}
            </div>
          </section>
        )}
      </div>

      {/* Sticky buy bar, mobile only */}
      <div className="buy-bar">
        <div>
          <small className="muted">{product.name}</small>
          <b className="price">{taka(product.price)}</b>
        </div>
        {inStock ? (
          <button className="btn" onClick={() => add(false)}>Add to cart</button>
        ) : (
          <span className="danger">Out of stock</span>
        )}
      </div>
    </>
  );
}
