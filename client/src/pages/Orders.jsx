import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api, taka } from '../api.js';
import OrderTimeline, { shortId } from '../components/OrderTimeline.jsx';

const STATUS = { pending: 'Pending', confirmed: 'Confirmed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };
const PAY = { unpaid: 'Not paid yet', pending_verification: 'Payment pending', paid: 'Paid' };

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const { hash } = useLocation();

  const load = () => {
    setError('');
    api('/orders/my').then(setOrders).catch((e) => setError(e.message));
  };
  useEffect(load, []);

  // "Track your order" links to /orders#<id>: scroll to that order
  useEffect(() => {
    if (orders && hash) document.getElementById(`order-${hash.slice(1)}`)?.scrollIntoView({ block: 'start' });
  }, [orders, hash]);

  return (
    <div className="page narrow">
      <div className="page-head"><h1>My orders</h1></div>
      {error ? (
        <div className="alert error" role="alert">Your orders could not be loaded. <button className="link-btn" onClick={load}>Try again</button></div>
      ) : !orders ? (
        <div aria-busy="true">{[0, 1].map((i) => <div key={i} className="card order skeleton-block" style={{ height: 200 }} />)}</div>
      ) : orders.length === 0 ? (
        <div className="empty card">
          <h2>No orders yet</h2>
          <p className="muted">When you place an order, you can follow it here.</p>
          <Link to="/shop" className="btn">Start shopping</Link>
        </div>
      ) : (
        <ul className="order-list">
          {orders.map((o) => (
            <li key={o._id} id={`order-${o._id}`} className={`card order ${hash === `#${o._id}` ? 'highlight' : ''}`}>
              <div className="order-head">
                <div>
                  <Link to={`/order/${o._id}`} className="order-id">{shortId(o._id)}</Link>
                  <small className="muted">{new Date(o.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small>
                </div>
                <span className={`status-pill ${o.status}`}>{STATUS[o.status]}</span>
              </div>
              <p className="order-items">{o.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}</p>
              <OrderTimeline order={o} />
              <div className="order-foot">
                <small className="muted">
                  {o.payment.method === 'cod' ? 'Cash on delivery' : o.payment.method === 'bkash' ? 'bKash' : 'Nagad'} · {PAY[o.payment.status]}
                </small>
                <b>{taka(o.total)}</b>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
