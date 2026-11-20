import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { taka } from '../api.js';

export default function Cart() {
  const { items, updateQty, removeItem, subtotal, keyOf } = useCart();
  const navigate = useNavigate();
  const toast = useToast();

  if (items.length === 0) {
    return (
      <div className="page center">
        <h2>Your cart is empty</h2>
        <Link to="/shop" className="btn">Go shopping</Link>
      </div>
    );
  }

  return (
    <div className="page narrow">
      <h1>Cart</h1>
      <div className="card list">
        {items.map((i) => {
          const key = keyOf(i);
          return (
            <div key={key} className="line">
              {i.image && <img src={i.image} alt={i.name} />}
              <div className="grow">
                <b>{i.name}</b>
                <small className="muted">{[i.color, i.size].filter(Boolean).join(' · ')}</small>
                <span>{taka(i.price)}</span>
              </div>
              <div className="qty">
                <button onClick={() => updateQty(key, i.quantity - 1)}>−</button>
                <span>{i.quantity}</span>
                <button onClick={() => updateQty(key, i.quantity + 1)}>+</button>
              </div>
              <b>{taka(i.price * i.quantity)}</b>
              <button className="link danger" onClick={() => { removeItem(key); toast(`${i.name} removed from cart`); }}>Remove</button>
            </div>
          );
        })}
      </div>
      <div className="row-between total-row">
        <span>Subtotal (delivery added at checkout)</span>
        <b className="price big">{taka(subtotal)}</b>
      </div>
      <button className="btn full" onClick={() => navigate('/checkout')}>Proceed to checkout</button>
    </div>
  );
}
