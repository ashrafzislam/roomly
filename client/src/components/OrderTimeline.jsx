// Order status timeline: Pending → Confirmed → Shipped → Delivered (or Cancelled), with the date of each step.
const FLOW = ['pending', 'confirmed', 'shipped', 'delivered'];
const LABEL = { pending: 'Order placed', confirmed: 'Confirmed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };
const HINT = {
  pending: 'Waiting for the seller to confirm your order.',
  confirmed: 'The seller has confirmed your order.',
  shipped: 'Your order is on the way.',
  delivered: 'Your order was delivered.',
};
const when = (d) => d && new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export const shortId = (id) => `#${String(id).slice(-6).toUpperCase()}`;

export default function OrderTimeline({ order }) {
  // older orders have no history: we only know when they were placed
  const at = {};
  for (const h of order.history || []) at[h.status] = h.at;
  at.pending ??= order.createdAt;

  const cancelled = order.status === 'cancelled';
  const reached = cancelled ? FLOW.filter((s) => at[s]) : FLOW.slice(0, FLOW.indexOf(order.status) + 1);
  const steps = cancelled ? [...reached, 'cancelled'] : FLOW;

  return (
    <ol className={`timeline ${cancelled ? 'is-cancelled' : ''}`} aria-label="Order status">
      {steps.map((s) => {
        const done = s === 'cancelled' || reached.includes(s);
        const current = s === order.status;
        return (
          <li key={s} className={`${done ? 'done' : ''} ${current ? 'current' : ''} ${s}`} aria-current={current ? 'step' : undefined}>
            <span className="tl-dot" aria-hidden="true">{s === 'cancelled' ? '✕' : done ? '✓' : ''}</span>
            <div>
              <b>{LABEL[s]}</b>
              {at[s] && done && <small>{when(at[s])}</small>}
              {current && HINT[s] && <small className="tl-hint">{HINT[s]}</small>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
