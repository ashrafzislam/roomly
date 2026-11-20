import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, taka, getShop, SHOP_DEFAULTS } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Checkout() {
  const { user } = useAuth();
  const { items, subtotal, clear } = useCart();
  const [shop, setShop] = useState(SHOP_DEFAULTS);
  useEffect(() => { getShop().then(setShop); }, []);
  const DELIVERY = { inside_dhaka: shop.deliveryDhaka, outside_dhaka: shop.deliveryOutside };
  // number shown to customers for bKash / Nagad "Send Money"
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: '',
    area: 'inside_dhaka',
    method: 'cod',
    transactionId: '',
  });
  const [error, setError] = useState('');
  const toast = useToast();
  const [placing, setPlacing] = useState(false);
  const [order, setOrder] = useState(null);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const delivery = DELIVERY[form.area];

  async function placeOrder(e) {
    e.preventDefault();
    setError('');
    setPlacing(true);
    try {
      const result = await api('/orders', {
        method: 'POST',
        body: {
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity, color: i.color, size: i.size })),
          shipping: { name: form.name, phone: form.phone, address: form.address, area: form.area },
          payment: { method: form.method, transactionId: form.transactionId },
        },
      });
      setOrder(result);
      clear();
      toast('Order placed successfully');
    } catch (err) {
      setError(err.message);
      toast(err.message, { type: 'error' });
    } finally {
      setPlacing(false);
    }
  }

  if (order) {
    return (
      <div className="page center">
        <h1>🎉 Order placed!</h1>
        <p>Order ID: <code>{order._id}</code></p>
        <p>Total: <b>{taka(order.total)}</b></p>
        <p className="muted">
          {order.payment.method === 'cod'
            ? 'Please keep the cash ready when the delivery arrives.'
            : 'We will verify your transaction ID and confirm your order soon.'}
        </p>
        <Link to="/orders" className="btn">Track my orders</Link>
      </div>
    );
  }

  if (items.length === 0) {
    return <div className="page center"><h2>Your cart is empty</h2><Link to="/shop" className="btn">Go shopping</Link></div>;
  }

  return (
    <form className="page checkout" onSubmit={placeOrder}>
      <div className="card form">
        <h2>Delivery details</h2>
        <label>Full name<input required value={form.name} onChange={set('name')} /></label>
        <label>Phone<input required pattern="01[0-9]{9}" title="11-digit Bangladeshi number, e.g. 017XXXXXXXX" value={form.phone} onChange={set('phone')} /></label>
        <label>Address<textarea required rows={3} value={form.address} onChange={set('address')} /></label>
        <label>
          Area
          <select value={form.area} onChange={set('area')}>
            <option value="inside_dhaka">Inside Dhaka ({taka(shop.deliveryDhaka)})</option>
            <option value="outside_dhaka">Outside Dhaka ({taka(shop.deliveryOutside)})</option>
          </select>
        </label>

        <h2>Payment</h2>
        <div className="pay-options">
          {[
            ['cod', '💵 Cash on delivery'],
            ['bkash', 'bKash'],
            ['nagad', 'Nagad'],
          ].map(([value, label]) => (
            <label key={value} className={`pay ${form.method === value ? 'active' : ''} ${value}`}>
              <input type="radio" name="method" value={value} checked={form.method === value} onChange={set('method')} />
              {label}
            </label>
          ))}
        </div>
        {form.method !== 'cod' && (
          <div className="pay-info">
            <p>
              Send <b>{taka(subtotal + delivery)}</b> to <b>{form.method === 'bkash' ? shop.bkash : shop.nagad}</b> using {form.method === 'bkash' ? 'bKash' : 'Nagad'} "Send Money",
              then enter the transaction ID (TrxID) below.
            </p>
            <label>Transaction ID<input required value={form.transactionId} onChange={set('transactionId')} placeholder="e.g. 9K7A2B3C4D" /></label>
          </div>
        )}
      </div>

      <div className="card summary">
        <h2>Order summary</h2>
        {items.map((i) => (
          <div key={`${i.productId}-${i.color}-${i.size}`} className="row-between">
            <span>{i.name} × {i.quantity}</span>
            <span>{taka(i.price * i.quantity)}</span>
          </div>
        ))}
        <hr />
        <div className="row-between"><span>Subtotal</span><span>{taka(subtotal)}</span></div>
        <div className="row-between"><span>Delivery</span><span>{taka(delivery)}</span></div>
        <div className="row-between total-row"><b>Total</b><b className="price big">{taka(subtotal + delivery)}</b></div>
        {error && <p className="alert error">{error}</p>}
        <button className="btn full lg" disabled={placing}>{placing ? 'Placing order…' : 'Place order'}</button>
      </div>
    </form>
  );
}
