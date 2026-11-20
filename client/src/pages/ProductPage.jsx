import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api, taka, getShop, SHOP_DEFAULTS } from '../api.js';
import { useCart } from '../context/CartContext.jsx';

export default function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState('');
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [shop, setShop] = useState(SHOP_DEFAULTS);

  useEffect(() => { getShop().then(setShop); }, []);

  useEffect(() => {
    api(`/products/${id}`)
      .then((p) => {
        setProduct(p);
        setColor(p.colors?.[0] || '');
        setSize(p.sizes?.[0] || '');
      })
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="page center"><h2>{error}</h2></div>;
  if (!product) return <div className="page center">Loading…</div>;

  function add(goToCart) {
    addItem(product, { color, size, quantity: qty });
    if (goToCart) navigate('/cart');
    else {
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    }
  }

  return (
    <div className="page product-page">
      <div className="viewer card">
        {product.modelUrl ? (
          <model-viewer
            src={product.modelUrl}
            poster={product.image}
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
            <button slot="ar-button" className="btn ar-btn">📱 View in your room</button>
          </model-viewer>
        ) : (
          <img src={product.image} alt={product.name} />
        )}
        <small className="hint">Drag to rotate · Scroll to zoom</small>
      </div>

      <div className="details">
        <small className="muted">{product.category}</small>
        <h1>{product.name}</h1>
        <p className="price big">{taka(product.price)}</p>
        <p className="muted">{product.description}</p>

        {product.colors?.length > 0 && (
          <div className="option">
            <b>Color</b>
            <div className="chips">
              {product.colors.map((c) => (
                <button key={c} className={`chip ${c === color ? 'active' : ''}`} onClick={() => setColor(c)}>{c}</button>
              ))}
            </div>
          </div>
        )}
        {product.sizes?.length > 0 && (
          <div className="option">
            <b>Size</b>
            <div className="chips">
              {product.sizes.map((s) => (
                <button key={s} className={`chip ${s === size ? 'active' : ''}`} onClick={() => setSize(s)}>{s}</button>
              ))}
            </div>
          </div>
        )}

        {product.stock > 0 ? (
          <>
            <div className="option">
              <b>Quantity</b>
              <div className="qty">
                <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                <span>{qty}</span>
                <button onClick={() => setQty(Math.min(product.stock, qty + 1))}>+</button>
                <small className="muted">{product.stock} available</small>
              </div>
            </div>
            <div className="hero-actions">
              <button className="btn" onClick={() => add(true)}>Buy now</button>
              <button className="btn ghost" onClick={() => add(false)}>{added ? '✓ Added' : 'Add to cart'}</button>
            </div>
          </>
        ) : (
          <p className="danger">Out of stock</p>
        )}
        <p className="muted small-print">
          🚚 Delivery: {taka(shop.deliveryDhaka)} inside Dhaka · {taka(shop.deliveryOutside)} outside Dhaka &nbsp;|&nbsp; 💳 bKash · Nagad · Cash on delivery
        </p>
      </div>
    </div>
  );
}
