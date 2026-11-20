import { useEffect, useState } from 'react';
import { api, taka } from '../api.js';

const STEPS = ['pending', 'confirmed', 'shipped', 'delivered'];

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/orders/my').then(setOrders).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="page center"><p className="danger">{error}</p></div>;
  if (!orders) return <div className="page center">Loading…</div>;

  return (
    <div className="page narrow">
      <h1>My orders</h1>
      {orders.length === 0 && <p className="muted">You have no orders yet.</p>}
      {orders.map((o) => (
        <div key={o._id} className="card order">
          <div className="row-between">
            <small className="muted">#{o._id.slice(-6).toUpperCase()} · {new Date(o.createdAt).toLocaleString()}</small>
            <b>{taka(o.total)}</b>
          </div>
          <p>{o.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}</p>
          {o.status === 'cancelled' ? (
            <p className="danger">Cancelled</p>
          ) : (
            <div className="tracker">
              {STEPS.map((s, idx) => (
                <div key={s} className={`step ${STEPS.indexOf(o.status) >= idx ? 'done' : ''}`}>
                  <span />{s}
                </div>
              ))}
            </div>
          )}
          <small className="muted">
            Payment: {o.payment.method.toUpperCase()} · {o.payment.status.replace('_', ' ')}
          </small>
        </div>
      ))}
    </div>
  );
}
