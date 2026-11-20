import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, taka } from '../../api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { thumbSrc } from '../../media.js';

const STATUSES = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

export default function Dashboard() {
  const [tab, setTab] = useState('orders');
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const toast = useToast();

  function load() {
    Promise.all([api('/orders/stats'), api('/products/mine'), api('/orders/seller')])
      .then(([s, p, o]) => { setStats(s); setProducts(p); setOrders(o); })
      .catch((e) => setError(e.message));
  }
  useEffect(load, []);

  async function updateOrder(id, body) {
    try {
      await api(`/orders/${id}/status`, { method: 'PATCH', body });
      toast(body.status ? `Order marked as ${body.status}` : 'Payment status updated');
      load();
    } catch (e) {
      toast(e.message, { type: 'error' });
    }
  }

  async function deleteProduct(id) {
    if (!window.confirm('Delete this product?')) return;
    try {
      await api(`/products/${id}`, { method: 'DELETE' });
      toast('Product deleted');
      load();
    } catch (e) {
      toast(e.message, { type: 'error' });
    }
  }

  return (
    <div className="page">
      <div className="row-between">
        <h1>Seller dashboard</h1>
        <Link to="/seller/new" className="btn">+ Add product</Link>
      </div>
      {error && <p className="alert error">{error}</p>}

      {stats && (
        <div className="stats">
          <div className="card stat"><small>Revenue</small><b>{taka(stats.revenue)}</b></div>
          <div className="card stat"><small>Orders</small><b>{stats.orders}</b></div>
          <div className="card stat"><small>Pending</small><b>{stats.pending}</b></div>
          <div className="card stat"><small>Products</small><b>{stats.products}</b></div>
          <div className="card stat"><small>Low stock (≤3)</small><b className={stats.lowStock ? 'danger' : ''}>{stats.lowStock}</b></div>
        </div>
      )}

      <div className="chips tabs">
        <button className={`chip ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>Orders ({orders.length})</button>
        <button className={`chip ${tab === 'products' ? 'active' : ''}`} onClick={() => setTab('products')}>Products ({products.length})</button>
      </div>

      {tab === 'orders' && (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr>
            </thead>
            <tbody>
              {orders.length === 0 && <tr><td colSpan={6} className="muted">No orders yet.</td></tr>}
              {orders.map((o) => (
                <tr key={o._id}>
                  <td>#{o._id.slice(-6).toUpperCase()}<br /><small className="muted">{new Date(o.createdAt).toLocaleDateString()}</small></td>
                  <td>{o.shipping.name}<br /><small className="muted">{o.shipping.phone}<br />{o.shipping.address}</small></td>
                  <td>{o.items.map((i, idx) => <div key={idx}>{i.name} × {i.quantity}{i.color ? ` (${i.color}${i.size ? `, ${i.size}` : ''})` : ''}</div>)}</td>
                  <td>{taka(o.total)}</td>
                  <td>
                    {o.payment.method.toUpperCase()}
                    {o.payment.transactionId && <><br /><small className="muted">TrxID: {o.payment.transactionId}</small></>}
                    <select value={o.payment.status} onChange={(e) => updateOrder(o._id, { paymentStatus: e.target.value })}>
                      <option value="unpaid">unpaid</option>
                      <option value="pending_verification">verify</option>
                      <option value="paid">paid</option>
                    </select>
                  </td>
                  <td>
                    <select value={o.status} onChange={(e) => updateOrder(o._id, { status: e.target.value })}>
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'products' && (
        <div className="card table-wrap">
          <table>
            <thead><tr><th></th><th>Name</th><th>Price</th><th>Stock</th><th>3D</th><th></th></tr></thead>
            <tbody>
              {products.length === 0 && <tr><td colSpan={6} className="muted">No products yet.</td></tr>}
              {products.map((p) => (
                <tr key={p._id}>
                  <td>{thumbSrc(p) && <img className="mini" src={thumbSrc(p)} alt="" />}</td>
                  <td><Link to={`/product/${p._id}`}>{p.name}</Link><br /><small className="muted">{p.category}</small></td>
                  <td>{taka(p.price)}</td>
                  <td className={p.stock <= 3 ? 'danger' : ''}>{p.stock}</td>
                  <td>{p.media?.model || p.modelUrl ? '✓' : '—'}</td>
                  <td className="actions">
                    <Link to={`/seller/edit/${p._id}`}>Edit</Link>
                    <button className="link danger" onClick={() => deleteProduct(p._id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
