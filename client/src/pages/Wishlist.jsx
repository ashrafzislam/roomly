import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, taka } from '../api.js';
import { useWishlist } from '../context/WishlistContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import ProductImage from '../components/ProductImage.jsx';
import { SkeletonCard } from '../components/ProductCard.jsx';
import { HeartIcon } from '../components/Icons.jsx';

export default function Wishlist() {
  const { ids, toggle } = useWishlist();
  const { addItem, items: cart } = useCart();
  const { user } = useAuth();
  const toast = useToast();
  const [products, setProducts] = useState(null);
  const [error, setError] = useState('');
  const key = ids.join(',');

  useEffect(() => {
    if (!ids.length) return setProducts([]);
    setError('');
    api(`/products?ids=${key}&page=1&limit=60`)
      .then((r) => {
        const byId = new Map(r.items.map((p) => [p._id, p]));
        setProducts(ids.map((id) => byId.get(id)).filter(Boolean).reverse()); // newest saved first
      })
      .catch((e) => setError(e.message));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  function addToCart(p) {
    const inCart = cart.filter((i) => i.productId === p._id).reduce((s, i) => s + i.quantity, 0);
    if (inCart + 1 > p.stock) return toast(`Only ${p.stock} available`, { type: 'error' });
    addItem(p, { color: p.colors?.[0], size: p.sizes?.[0], quantity: 1 });
    toast(`${p.name} added to cart`, { action: { label: 'View cart', to: '/cart' } });
  }

  return (
    <div className="page wishlist-page">
      <div className="page-head">
        <div>
          <h1>Wishlist</h1>
          <p className="muted">{ids.length} saved {ids.length === 1 ? 'product' : 'products'}</p>
        </div>
      </div>
      {!user && ids.length > 0 && (
        <p className="alert info">Saved on this device. <Link to="/login" state={{ from: '/wishlist' }}>Log in</Link> to keep your wishlist in your account.</p>
      )}

      {error ? (
        <p className="alert error">Your wishlist could not be loaded. {error}</p>
      ) : products === null ? (
        <div className="grid">{Array.from({ length: Math.min(ids.length, 4) || 4 }, (_, i) => <SkeletonCard key={i} />)}</div>
      ) : products.length === 0 ? (
        <div className="empty card">
          <span className="empty-icon" aria-hidden="true"><HeartIcon width={32} height={32} /></span>
          <h2>Your wishlist is empty</h2>
          <p className="muted">Tap the heart on any product to save it for later.</p>
          <Link to="/shop" className="btn">Browse products</Link>
        </div>
      ) : (
        <ul className="grid wish-grid">
          {products.map((p) => (
            <li key={p._id} className="card wish-card">
              <Link to={`/product/${p._id}`} className="wish-thumb">
                <ProductImage product={p} loading="lazy" />
              </Link>
              <div className="card-body">
                <small className="eyebrow">{p.category}</small>
                <Link to={`/product/${p._id}`} className="wish-name"><h3>{p.name}</h3></Link>
                <div className="row-between">
                  <strong className="price">{taka(p.price)}</strong>
                  <small className={p.stock <= 0 ? 'danger' : p.stock <= 3 ? 'warn' : 'ok'}>
                    {p.stock <= 0 ? 'Out of stock' : p.stock <= 3 ? `Only ${p.stock} left` : 'In stock'}
                  </small>
                </div>
                <div className="wish-actions">
                  <button className="btn small" disabled={p.stock <= 0} onClick={() => addToCart(p)}>Add to cart</button>
                  <button className="btn ghost small" onClick={() => toggle(p)} aria-label={`Remove ${p.name} from wishlist`}>Remove</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
