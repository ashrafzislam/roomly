// Step 4 of checkout: /order/:id (also reachable later from "My orders")
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api, taka, getShop, SHOP_DEFAULTS } from '../api.js';
import CheckoutSteps from '../components/CheckoutSteps.jsx';
import OrderTimeline, { shortId } from '../components/OrderTimeline.jsx';

export default function OrderConfirmation() {
  const { id } = useParams();
  const { state } = useLocation();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [shop, setShop] = useState(SHOP_DEFAULTS);

  useEffect(() => {
    getShop().then(setShop);
    api(`/orders/${id}`).then(setOrder).catch((e) => setError(e.message));
  }, [id]);

  if (error) {
    return (
      <div className="page center">
        <h2>{error}</h2>
        <Link to="/orders" className="btn">My orders</Link>
      </div>
    );
  }
  if (!order) {
    return (
      <div className="page narrow" aria-busy="true">
        <div className="card skeleton-block" style={{ height: 320 }} />
      </div>
    );
  }

  const fresh = state?.justPlaced;
  const cod = order.payment.method === 'cod';
  const payName = order.payment.method === 'bkash' ? 'bKash' : 'Nagad';

  return (
    <div className="page narrow confirm-page">
      {fresh && <CheckoutSteps current={3} />}
      <section className="card confirm-card">
        <span className="confirm-check" aria-hidden="true">✓</span>
        <h1>{fresh ? 'Thank you! Your order is placed.' : `Order ${shortId(order._id)}`}</h1>
        <p className="confirm-number">Order number <b>{shortId(order._id)}</b></p>
        <p className="muted">
          {cod
            ? `Please keep ${taka(order.total)} in cash ready when the delivery arrives.`
            : order.payment.status === 'paid'
              ? `Your ${payName} payment was verified.`
              : `The seller will check your ${payName} payment (TrxID ${order.payment.transactionId}) and then confirm the order.`}
        </p>
        <div className="row-end confirm-actions">
          <Link to={`/orders#${order._id}`} className="btn">Track your order</Link>
          <Link to="/shop" className="btn ghost">Continue shopping</Link>
        </div>
      </section>

      <div className="confirm-grid">
        <section className="card confirm-box">
          <h2>Items</h2>
          <ul className="summary-items">
            {order.items.map((i, n) => (
              <li key={n}>
                <span className="grow">
                  <Link to={`/product/${i.product}`}>{i.name}</Link>
                  <small className="muted">{[i.color, i.size, `× ${i.quantity}`].filter(Boolean).join(' · ')}</small>
                </span>
                <span>{taka(i.price * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <hr />
          <div className="row-between"><span>Subtotal</span><span>{taka(order.subtotal)}</span></div>
          <div className="row-between"><span>Delivery ({order.shipping.area === 'inside_dhaka' ? 'inside Dhaka' : 'outside Dhaka'})</span><span>{taka(order.deliveryCharge)}</span></div>
          <div className="row-between total-row"><b>Total</b><b className="price big">{taka(order.total)}</b></div>
          <small className="muted">Payment: {cod ? 'Cash on delivery' : payName} · {order.payment.status.replace('_', ' ')}</small>
        </section>
        <section className="card confirm-box">
          <h2>Delivery to</h2>
          <p><b>{order.shipping.name}</b> · {order.shipping.phone}</p>
          <p className="muted">{[order.shipping.address, order.shipping.district, order.shipping.division].filter(Boolean).join(', ')}</p>
          {order.shipping.note && <p className="small-print">Note: {order.shipping.note}</p>}
          <h2 className="mt">Status</h2>
          <OrderTimeline order={order} />
          {!cod && order.payment.status !== 'paid' && (
            <p className="small-print">Questions about your payment? Contact the shop with your order number. bKash {shop.bkash} · Nagad {shop.nagad}</p>
          )}
        </section>
      </div>
    </div>
  );
}
