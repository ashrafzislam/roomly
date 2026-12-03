// Seller dashboard: KPIs, last-30-days chart, top sellers, recent reviews, orders and products tables.
import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, taka } from '../../api.js';
import { useToast } from '../../context/ToastContext.jsx';
import { thumbSrc } from '../../media.js';
import BarChart from '../../components/BarChart.jsx';
import { Stars } from '../../components/Stars.jsx';
import OrderTimeline, { shortId } from '../../components/OrderTimeline.jsx';
import { SearchIcon } from '../../components/Icons.jsx';

// Same rules as the server (routes/orders.js TRANSITIONS)
const NEXT = { pending: ['confirmed', 'cancelled'], confirmed: ['shipped', 'cancelled'], shipped: ['delivered', 'cancelled'], delivered: [], cancelled: [] };
const LABEL = { pending: 'Pending', confirmed: 'Confirmed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };
const ACTION = { confirmed: 'Confirm', shipped: 'Mark shipped', delivered: 'Mark delivered', cancelled: 'Cancel order' };
const PAY = { unpaid: 'Not paid', pending_verification: 'Check payment', paid: 'Paid' };
const METHOD = { cod: 'Cash on delivery', bkash: 'bKash', nagad: 'Nagad' };
const shortDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const compactTaka = (n) => (n >= 100000 ? `৳${Math.round(n / 1000)}k` : n >= 1000 ? `৳${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `৳${Math.round(n)}`);

function Kpi({ label, value, sub, tone }) {
  return (
    <div className={`card kpi ${tone || ''}`}>
      <small>{label}</small>
      <b>{value}</b>
      {sub && <span className="kpi-sub">{sub}</span>}
    </div>
  );
}

function OrderRow({ o, onChange, busy }) {
  const [open, setOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const next = NEXT[o.status];
  return (
    <>
      <tr className={open ? 'open' : ''}>
        <td>
          <button type="button" className="link-btn order-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>{shortId(o._id)}</button>
          <small className="muted">{new Date(o.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small>
        </td>
        <td>{o.shipping.name}<small className="muted">{o.shipping.phone}</small></td>
        <td className="hide-sm">{o.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}{o.otherItems > 0 && <small className="muted"> + {o.otherItems} from other sellers</small>}</td>
        <td>{taka(o.sellerSubtotal ?? o.total)}</td>
        <td>
          <span className={`pay-pill ${o.payment.status}`}>{PAY[o.payment.status]}</span>
          <small className="muted">{METHOD[o.payment.method]}</small>
        </td>
        <td><span className={`status-pill ${o.status}`}>{LABEL[o.status]}</span></td>
        <td className="row-actions">
          {next.filter((s) => s !== 'cancelled').map((s) => (
            <button key={s} type="button" className="btn small" disabled={busy} onClick={() => onChange(o._id, { status: s })}>{ACTION[s]}</button>
          ))}
          <button type="button" className="btn ghost small" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Hide' : 'Details'}</button>
        </td>
      </tr>
      {open && (
        <tr className="order-detail">
          <td colSpan={7}>
            <div className="od-grid">
              <div>
                <h4>Items</h4>
                <ul className="plain">{o.items.map((i, n) => <li key={n}>{i.name} × {i.quantity}{i.color ? ` · ${i.color}` : ''}{i.size ? ` · ${i.size}` : ''} <b>{taka(i.price * i.quantity)}</b></li>)}</ul>
                <p className="small-print">Order total {taka(o.total)} (delivery {taka(o.deliveryCharge)})</p>
              </div>
              <div>
                <h4>Deliver to</h4>
                <p>{o.shipping.name} · <a href={`tel:${o.shipping.phone}`}>{o.shipping.phone}</a></p>
                <p className="muted">{[o.shipping.address, o.shipping.district, o.shipping.division].filter(Boolean).join(', ')}</p>
                {o.shipping.note && <p className="small-print">Note: {o.shipping.note}</p>}
              </div>
              <div>
                <h4>Payment</h4>
                <p>{METHOD[o.payment.method]}{o.payment.transactionId && <> · TrxID <code>{o.payment.transactionId}</code></>}</p>
                {o.payment.method !== 'cod' && o.payment.status !== 'paid' && (
                  <button type="button" className="btn small" disabled={busy} onClick={() => onChange(o._id, { paymentStatus: 'paid' })}>I received this payment</button>
                )}
                {o.payment.method === 'cod' && o.payment.status !== 'paid' && o.status === 'delivered' && (
                  <button type="button" className="btn ghost small" disabled={busy} onClick={() => onChange(o._id, { paymentStatus: 'paid' })}>Cash received</button>
                )}
              </div>
              <div>
                <h4>Status</h4>
                <OrderTimeline order={o} />
                {next.includes('cancelled') && (
                  confirmCancel ? (
                    <div className="cancel-confirm" role="alert">
                      <p>Cancel {shortId(o._id)}? The stock goes back to your products. This cannot be undone.</p>
                      <div className="row-end">
                        <button type="button" className="btn ghost small" onClick={() => setConfirmCancel(false)}>Keep order</button>
                        <button type="button" className="btn danger-btn small" disabled={busy} onClick={() => { setConfirmCancel(false); onChange(o._id, { status: 'cancelled' }); }}>Yes, cancel</button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" className="link-btn danger" onClick={() => setConfirmCancel(true)}>Cancel order…</button>
                  )
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function Dashboard() {
  const [tab, setTab] = useState('orders');
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState(null);
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [series, setSeries] = useState('revenue');
  const [orderQ, setOrderQ] = useState('');
  const [orderStatus, setOrderStatus] = useState('all');
  const [productQ, setProductQ] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const toast = useToast();

  function load() {
    setError('');
    return Promise.all([api('/orders/stats'), api('/products/mine'), api('/orders/seller')])
      .then(([s, p, o]) => { setStats(s); setProducts(p); setOrders(o); })
      .catch((e) => setError(e.message));
  }
  useEffect(() => { load(); }, []);

  async function updateOrder(id, body) {
    setBusy(true);
    try {
      await api(`/orders/${id}/status`, { method: 'PATCH', body });
      toast(body.status ? `Order ${shortId(id)}: ${LABEL[body.status].toLowerCase()}` : 'Payment marked as received');
      await load();
    } catch (e) {
      toast(e.message, { type: 'error' });
    } finally {
      setBusy(false);
    }
  }

  async function deleteProduct(p) {
    try {
      await api(`/products/${p._id}`, { method: 'DELETE' });
      toast(`${p.name} deleted`);
      setDeleting(null);
      load();
    } catch (e) {
      toast(e.message, { type: 'error' });
    }
  }

  const shownOrders = useMemo(() => {
    const q = orderQ.trim().toLowerCase().replace(/^#/, '');
    return (orders || []).filter((o) =>
      (orderStatus === 'all' || o.status === orderStatus || (orderStatus === 'verify' && o.payment.status === 'pending_verification')) &&
      (!q || o._id.slice(-6).toLowerCase().includes(q) || o.shipping.name.toLowerCase().includes(q) || o.shipping.phone.includes(q) || o.items.some((i) => i.name.toLowerCase().includes(q))));
  }, [orders, orderQ, orderStatus]);

  const shownProducts = useMemo(() => {
    const q = productQ.trim().toLowerCase();
    return (products || []).filter((p) => (!lowOnly || p.stock <= 3) && (!q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)));
  }, [products, productQ, lowOnly]);

  const counts = useMemo(() => {
    const c = { all: orders?.length || 0, verify: 0 };
    for (const o of orders || []) { c[o.status] = (c[o.status] || 0) + 1; if (o.payment.status === 'pending_verification') c.verify++; }
    return c;
  }, [orders]);

  const chartData = (stats?.days || []).map((d) => ({
    key: d.day, label: shortDay(d.day), value: d[series],
    note: series === 'sales' ? `${d.orders} ${d.orders === 1 ? 'order' : 'orders'}` : undefined,
  }));
  const chartTotal = chartData.reduce((s, d) => s + d.value, 0);

  if (error && !stats) {
    return (
      <div className="page center">
        <p className="alert error">The dashboard could not be loaded. {error}</p>
        <button className="btn" onClick={load}>Try again</button>
      </div>
    );
  }

  return (
    <div className="page dashboard">
      <div className="page-head">
        <h1>Dashboard</h1>
        <Link to="/seller/new" className="btn">+ Add product</Link>
      </div>

      {!stats ? (
        <div className="kpis" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <div key={i} className="card kpi skeleton-block" />)}</div>
      ) : (
        <div className="kpis">
          <Kpi label="Revenue" value={taka(stats.revenue)} sub="from delivered orders" />
          <Kpi label="Orders" value={stats.orders} sub={`${taka(stats.sales)} in sales`} />
          <Kpi label="Pending" value={stats.pending} sub={stats.pending ? 'need your confirmation' : 'all caught up'} tone={stats.pending ? 'attention' : ''} />
          <Kpi label="Products" value={stats.products} />
          <Kpi label="Low stock" value={stats.lowStock} sub={stats.outOfStock ? `${stats.outOfStock} out of stock` : '3 or fewer left'} tone={stats.lowStock ? 'attention' : ''} />
          <Kpi label="Avg. rating" value={stats.avgRating ? `${stats.avgRating.toFixed(1)}★` : '—'} sub={stats.ratingCount ? `${stats.ratingCount} reviews` : 'no reviews yet'} />
        </div>
      )}

      <div className="dash-grid">
        <section className="card dash-card chart-card" aria-labelledby="chart-title">
          <div className="row-between">
            <div>
              <h2 id="chart-title">{series === 'revenue' ? 'Revenue' : 'Sales'}, last 30 days</h2>
              <p className="small-print">{series === 'revenue' ? 'Delivered orders, by delivery day' : 'Orders placed (not cancelled), by order day'} · total {taka(chartTotal)}</p>
            </div>
            <div className="seg" role="group" aria-label="Chart data">
              <button type="button" className={series === 'revenue' ? 'on' : ''} aria-pressed={series === 'revenue'} onClick={() => setSeries('revenue')}>Revenue</button>
              <button type="button" className={series === 'sales' ? 'on' : ''} aria-pressed={series === 'sales'} onClick={() => setSeries('sales')}>Sales</button>
            </div>
          </div>
          {stats ? (
            <BarChart data={chartData} format={compactTaka} label={`${series === 'revenue' ? 'Revenue' : 'Sales'} per day, last 30 days`}
              empty={series === 'revenue' ? 'No delivered orders in the last 30 days' : 'No orders in the last 30 days'} />
          ) : <div className="skeleton-block" style={{ height: 200, borderRadius: 16 }} />}
        </section>

        <section className="card dash-card" aria-labelledby="top-title">
          <h2 id="top-title">Top sellers</h2>
          {!stats ? <div className="skeleton-line" /> : stats.topProducts.length === 0 ? (
            <p className="muted small-print">No sales yet. Your best sellers will show here.</p>
          ) : (
            <ol className="top-list">
              {stats.topProducts.map((p) => (
                <li key={p._id}>
                  {p.thumb ? <img src={p.thumb} alt="" /> : <span className="img-placeholder" />}
                  <Link to={`/product/${p._id}`} className="grow">{p.name}</Link>
                  <span className="top-qty"><b>{p.qty}</b> sold</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="card dash-card" aria-labelledby="rev-title">
        <h2 id="rev-title">Recent reviews</h2>
        {!stats ? <div className="skeleton-line" /> : stats.recentReviews.length === 0 ? (
          <p className="muted small-print">No reviews yet. Customers can review a product from its page.</p>
        ) : (
          <ul className="recent-reviews">
            {stats.recentReviews.map((r) => (
              <li key={r._id}>
                <Stars value={r.rating} size={14} />
                <div className="grow">
                  <b>{r.title || (r.body ? r.body.slice(0, 60) : `${r.rating} stars`)}</b>
                  <small className="muted">{r.user}{r.verified ? ' · verified purchase' : ''} · {r.product ? <Link to={`/product/${r.product._id}#reviews`}>{r.product.name}</Link> : 'deleted product'}</small>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="chips tabs" role="tablist" aria-label="Tables">
        <button role="tab" aria-selected={tab === 'orders'} className={`chip ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>Orders ({orders?.length ?? '…'})</button>
        <button role="tab" aria-selected={tab === 'products'} className={`chip ${tab === 'products' ? 'active' : ''}`} onClick={() => setTab('products')}>Products ({products?.length ?? '…'})</button>
      </div>

      {tab === 'orders' ? (
        <section className="card dash-table" role="tabpanel" aria-label="Orders">
          <div className="table-tools">
            <label className="search-box">
              <SearchIcon width={18} height={18} />
              <span className="sr-only">Search orders</span>
              <input type="search" placeholder="Order #, name, phone or product" value={orderQ} onChange={(e) => setOrderQ(e.target.value)} />
            </label>
            <label>
              <span className="sr-only">Filter by status</span>
              <select value={orderStatus} onChange={(e) => setOrderStatus(e.target.value)}>
                <option value="all">All statuses ({counts.all})</option>
                {Object.keys(LABEL).map((s) => <option key={s} value={s}>{LABEL[s]} ({counts[s] || 0})</option>)}
                <option value="verify">bKash/Nagad to check ({counts.verify})</option>
              </select>
            </label>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Order</th><th>Customer</th><th className="hide-sm">Items</th><th>Your items</th><th>Payment</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {!orders ? (
                  <tr><td colSpan={7}><div className="skeleton-line" /><div className="skeleton-line" /></td></tr>
                ) : shownOrders.length === 0 ? (
                  <tr><td colSpan={7} className="table-empty">{orders.length ? 'No orders match your search.' : 'No orders yet. They will appear here as soon as a customer orders.'}</td></tr>
                ) : shownOrders.map((o) => <OrderRow key={o._id} o={o} onChange={updateOrder} busy={busy} />)}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="card dash-table" role="tabpanel" aria-label="Products">
          <div className="table-tools">
            <label className="search-box">
              <SearchIcon width={18} height={18} />
              <span className="sr-only">Search products</span>
              <input type="search" placeholder="Search your products" value={productQ} onChange={(e) => setProductQ(e.target.value)} />
            </label>
            <button type="button" className={`chip ${lowOnly ? 'active' : ''}`} aria-pressed={lowOnly} onClick={() => setLowOnly(!lowOnly)}>
              Low stock ({(products || []).filter((p) => p.stock <= 3).length})
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th><span className="sr-only">Photo</span></th><th>Product</th><th>Price</th><th>Stock</th><th className="hide-sm">Rating</th><th className="hide-sm">3D</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {!products ? (
                  <tr><td colSpan={7}><div className="skeleton-line" /><div className="skeleton-line" /></td></tr>
                ) : shownProducts.length === 0 ? (
                  <tr><td colSpan={7} className="table-empty">{products.length ? 'No products match.' : <>No products yet. <Link to="/seller/new">Add your first product</Link>.</>}</td></tr>
                ) : shownProducts.map((p) => (
                  <Fragment key={p._id}>
                    <tr>
                      <td>{thumbSrc(p) ? <img className="mini" src={thumbSrc(p)} alt="" /> : <span className="mini img-placeholder" />}</td>
                      <td><Link to={`/product/${p._id}`}>{p.name}</Link><small className="muted">{p.category}</small></td>
                      <td>{taka(p.price)}</td>
                      <td><span className={`stock-badge ${p.stock <= 0 ? 'out' : p.stock <= 3 ? 'low' : ''}`}>{p.stock <= 0 ? 'Out' : p.stock <= 3 ? `Low · ${p.stock}` : p.stock}</span></td>
                      <td className="hide-sm">{p.ratingCount ? <>{p.ratingAvg.toFixed(1)}★ <small className="muted">({p.ratingCount})</small></> : <span className="muted">—</span>}</td>
                      <td className="hide-sm">{p.media?.model || p.modelUrl ? '✓' : '—'}</td>
                      <td className="row-actions">
                        <Link to={`/seller/edit/${p._id}`} className="btn ghost small">Edit</Link>
                        <button type="button" className="btn ghost small danger" onClick={() => setDeleting(deleting === p._id ? null : p._id)} aria-expanded={deleting === p._id}>Delete</button>
                      </td>
                    </tr>
                    {deleting === p._id && (
                      <tr className="order-detail"><td colSpan={7}>
                        <div className="cancel-confirm" role="alert">
                          <p>Delete <b>{p.name}</b>? Its photos and 3D model are removed too. This cannot be undone.</p>
                          <div className="row-end">
                            <button type="button" className="btn ghost small" onClick={() => setDeleting(null)}>Keep it</button>
                            <button type="button" className="btn danger-btn small" onClick={() => deleteProduct(p)}>Yes, delete</button>
                          </div>
                        </div>
                      </td></tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
