import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { taka } from '../api.js';
import CheckoutSteps from '../components/CheckoutSteps.jsx';
import { CartIcon } from '../components/Icons.jsx';

export default function Cart() {
  const { items, updateQty, removeItem, subtotal, keyOf, count } = useCart();
  const navigate = useNavigate();
  const toast = useToast();

  if (items.length === 0) {
    return (
      <div className="page narrow">
        <CheckoutSteps current={0} />
        <div className="empty card">
          <span className="empty-icon" aria-hidden="true"><CartIcon width={30} height={30} /></span>
          <h2>Your cart is empty</h2>
          <p className="muted">Find something you love, see it in 3D, then add it here.</p>
          <div className="row-end">
            <Link to="/shop" className="btn">Go shopping</Link>
            <Link to="/wishlist" className="btn ghost">Open wishlist</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page checkout-page">
      <CheckoutSteps current={0} />
      <div className="checkout">
        <section className="card list" aria-labelledby="cart-title">
          <h1 id="cart-title" className="checkout-title">Cart <small className="muted">({count} {count === 1 ? 'item' : 'items'})</small></h1>
          <ul className="lines">
            {items.map((i) => {
              const key = keyOf(i);
              return (
                <li key={key} className="line">
                  <Link to={`/product/${i.productId}`} className="line-img">
                    {i.image ? <img src={i.image} alt="" /> : <span className="img-placeholder" />}
                  </Link>
                  <div className="grow">
                    <Link to={`/product/${i.productId}`} className="line-name">{i.name}</Link>
                    {(i.color || i.size) && <small className="muted">{[i.color, i.size].filter(Boolean).join(' · ')}</small>}
                    <small className="muted">{taka(i.price)} each</small>
                    <div className="line-controls">
                      <div className="qty small">
                        <button type="button" onClick={() => updateQty(key, i.quantity - 1)} disabled={i.quantity <= 1} aria-label={`Decrease quantity of ${i.name}`}>−</button>
                        <span aria-live="polite" aria-label={`Quantity ${i.quantity}`}>{i.quantity}</span>
                        <button type="button" onClick={() => updateQty(key, i.quantity + 1)} disabled={i.quantity >= i.stock} aria-label={`Increase quantity of ${i.name}`}>+</button>
                      </div>
                      <button type="button" className="link-btn danger" onClick={() => { removeItem(key); toast(`${i.name} removed from cart`); }}>Remove</button>
                    </div>
                  </div>
                  <b className="line-total">{taka(i.price * i.quantity)}</b>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="card summary" aria-label="Order summary">
          <h2>Summary</h2>
          <div className="row-between"><span>Subtotal</span><b>{taka(subtotal)}</b></div>
          <div className="row-between muted"><span>Delivery</span><span>Next step</span></div>
          <hr />
          <div className="row-between total-row"><b>Total so far</b><b className="price big">{taka(subtotal)}</b></div>
          <button className="btn full lg" onClick={() => navigate('/checkout')}>Continue to delivery</button>
          <Link to="/shop" className="link-arrow center-link">Continue shopping</Link>
        </aside>
      </div>
    </div>
  );
}
