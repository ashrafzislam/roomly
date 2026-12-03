// Checkout in two steps: Delivery details → Payment. Then the order confirmation page (/order/:id).
// The server re-checks everything (prices, stock, phone, district, delivery charge); this page only helps the customer.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, taka, getShop, SHOP_DEFAULTS } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import CheckoutSteps from '../components/CheckoutSteps.jsx';
import { DIVISIONS, areaOf, isBdMobile, normalizePhone } from '../bd-locations.js';

const METHODS = [
  ['cod', 'Cash on delivery', 'Pay the delivery person in cash'],
  ['bkash', 'bKash', 'Send Money, then enter the TrxID'],
  ['nagad', 'Nagad', 'Send Money, then enter the TrxID'],
];

function validate(f, stage) {
  const e = {};
  if (f.name.trim().length < 2) e.name = 'Please enter your full name.';
  if (!isBdMobile(f.phone)) e.phone = 'Enter an 11-digit mobile number starting with 013–019, e.g. 01712345678.';
  if (!f.division) e.division = 'Choose your division.';
  if (!f.district) e.district = 'Choose your district.';
  if (f.address.trim().length < 8) e.address = 'Write your full address: house, road, area, thana.';
  if (stage === 'payment' && f.method !== 'cod' && !/^[A-Z0-9]{6,20}$/i.test(f.transactionId.trim())) {
    e.transactionId = 'Enter the transaction ID (TrxID) from the bKash/Nagad message: 6–20 letters and numbers.';
  }
  return e;
}

function Field({ id, label, error, hint, children }) {
  return (
    <div className={`field ${error ? 'invalid' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <span className="field-error" id={`${id}-err`} role="alert">{error}</span> : hint && <small className="muted field-hint" id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

export default function Checkout() {
  const { user, updateUser } = useAuth();
  const { items, subtotal, clear } = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const [shop, setShop] = useState(SHOP_DEFAULTS);
  useEffect(() => { getShop().then(setShop); }, []);
  // the mobile total bar is fixed at the bottom; this moves the chat button above it
  useEffect(() => {
    document.body.classList.add('has-buy-bar');
    return () => document.body.classList.remove('has-buy-bar');
  }, []);

  const saved = user?.lastAddress;
  const [form, setForm] = useState({
    name: saved?.name || user?.name || '',
    phone: saved?.phone || user?.phone || '',
    division: saved?.division || '',
    district: saved?.district || '',
    address: saved?.address || '',
    note: '',
    method: 'cod',
    transactionId: '',
  });
  const [stage, setStage] = useState('delivery');
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [serverError, setServerError] = useState('');
  const topRef = useRef(null);

  const errors = validate(form, stage);
  const show = (k) => (submitted || touched[k]) && errors[k];
  const set = (key) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value, ...(key === 'division' ? { district: DIVISIONS[value]?.length === 1 ? DIVISIONS[value][0] : '' } : {}) }));
  };
  const blur = (key) => () => setTouched((t) => ({ ...t, [key]: true }));
  const aria = (k) => ({ id: k, 'aria-invalid': Boolean(show(k)), 'aria-describedby': show(k) ? `${k}-err` : undefined, onBlur: blur(k) });

  const delivery = form.district ? (areaOf(form.district) === 'inside_dhaka' ? shop.deliveryDhaka : shop.deliveryOutside) : null;
  const total = subtotal + (delivery || 0);

  function focusFirstError(errs) {
    const first = ['name', 'phone', 'division', 'district', 'address', 'transactionId'].find((k) => errs[k]);
    if (first) document.getElementById(first)?.focus();
  }

  function toPayment(e) {
    e?.preventDefault();
    setSubmitted(true);
    const errs = validate(form, 'delivery');
    if (Object.keys(errs).length) return focusFirstError(errs);
    setSubmitted(false);
    setStage('payment');
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function placeOrder(e) {
    e?.preventDefault();
    setSubmitted(true);
    setServerError('');
    const errs = validate(form, 'payment');
    if (Object.keys(errs).length) {
      if (errs.transactionId && Object.keys(errs).length === 1) return focusFirstError(errs);
      setStage('delivery');
      return;
    }
    setPlacing(true);
    try {
      const order = await api('/orders', {
        method: 'POST',
        body: {
          items: items.map((i) => ({ productId: i.productId, quantity: i.quantity, color: i.color, size: i.size })),
          shipping: {
            name: form.name.trim(), phone: normalizePhone(form.phone), division: form.division, district: form.district,
            address: form.address.trim(), note: form.note.trim(),
          },
          payment: { method: form.method, transactionId: form.transactionId.trim() },
        },
      });
      updateUser?.({ lastAddress: { name: form.name.trim(), phone: normalizePhone(form.phone), division: form.division, district: form.district, address: form.address.trim() } });
      clear();
      navigate(`/order/${order._id}`, { replace: true, state: { justPlaced: true } });
    } catch (err) {
      setServerError(err.message);
      toast(err.message, { type: 'error' });
    } finally {
      setPlacing(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="page narrow">
        <CheckoutSteps current={1} />
        <div className="empty card"><h2>Your cart is empty</h2><Link to="/shop" className="btn">Go shopping</Link></div>
      </div>
    );
  }

  const payNumber = form.method === 'bkash' ? shop.bkash : shop.nagad;
  const payName = form.method === 'bkash' ? 'bKash' : 'Nagad';
  const primary = stage === 'delivery'
    ? { label: 'Continue to payment', onClick: toPayment }
    : { label: placing ? 'Placing order…' : `Place order · ${taka(total)}`, onClick: placeOrder };

  return (
    <div className="page checkout-page" ref={topRef}>
      <CheckoutSteps current={stage === 'delivery' ? 1 : 2} />
      <div className="checkout">
        {stage === 'delivery' ? (
          <form className="card form" onSubmit={toPayment} noValidate aria-labelledby="delivery-title">
            <h1 id="delivery-title" className="checkout-title">Delivery details</h1>
            {saved && <p className="small-print">We filled in your last address. Change anything you need.</p>}
            <div className="two">
              <Field id="name" label="Full name" error={show('name')}>
                <input {...aria('name')} autoComplete="name" maxLength={80} value={form.name} onChange={set('name')} />
              </Field>
              <Field id="phone" label="Mobile number" error={show('phone')} hint="For the delivery person, e.g. 01712345678">
                <input {...aria('phone')} type="tel" inputMode="numeric" autoComplete="tel" maxLength={16} placeholder="01XXXXXXXXX" value={form.phone} onChange={set('phone')} />
              </Field>
            </div>
            <div className="two">
              <Field id="division" label="Division" error={show('division')}>
                <select {...aria('division')} value={form.division} onChange={set('division')}>
                  <option value="">Choose division</option>
                  {Object.keys(DIVISIONS).map((d) => <option key={d}>{d}</option>)}
                </select>
              </Field>
              <Field id="district" label="District" error={show('district')}>
                <select {...aria('district')} value={form.district} onChange={set('district')} disabled={!form.division}>
                  <option value="">{form.division ? 'Choose district' : 'Choose a division first'}</option>
                  {(DIVISIONS[form.division] || []).map((d) => <option key={d}>{d}</option>)}
                </select>
              </Field>
            </div>
            {form.district && (
              <p className="delivery-note" aria-live="polite">
                Delivery to {form.district}: <b>{taka(delivery)}</b> ({areaOf(form.district) === 'inside_dhaka' ? 'inside Dhaka' : 'outside Dhaka'})
              </p>
            )}
            <Field id="address" label="Full address" error={show('address')} hint="House, road, area, thana">
              <textarea {...aria('address')} rows={3} maxLength={300} autoComplete="street-address" value={form.address} onChange={set('address')} />
            </Field>
            <Field id="note" label={<>Note for the seller <small className="muted">(optional)</small></>}>
              <textarea id="note" rows={2} maxLength={300} placeholder="e.g. Please call before coming" value={form.note} onChange={set('note')} />
            </Field>
            <button className="btn lg desktop-only">Continue to payment</button>
          </form>
        ) : (
          <form className="card form" onSubmit={placeOrder} noValidate aria-labelledby="payment-title">
            <div className="row-between">
              <h1 id="payment-title" className="checkout-title">Payment</h1>
              <button type="button" className="link-btn" onClick={() => setStage('delivery')}>Edit delivery</button>
            </div>
            <div className="address-recap">
              <b>{form.name}</b> · {normalizePhone(form.phone)}
              <span>{form.address}, {form.district}, {form.division}</span>
            </div>
            <fieldset className="pay-options">
              <legend className="sr-only">Payment method</legend>
              {METHODS.map(([value, label, sub]) => (
                <label key={value} className={`pay ${form.method === value ? 'active' : ''} ${value}`}>
                  <input type="radio" name="method" value={value} checked={form.method === value} onChange={set('method')} />
                  <b>{label}</b>
                  <small>{sub}</small>
                </label>
              ))}
            </fieldset>
            {form.method === 'cod' ? (
              <p className="pay-info">Pay <b>{taka(total)}</b> in cash when your order arrives.</p>
            ) : (
              <div className="pay-info">
                <ol className="pay-steps">
                  <li>Open {payName} and choose <b>Send Money</b>.</li>
                  <li>Send <b>{taka(total)}</b> to <b className="nowrap">{payNumber}</b>.</li>
                  <li>Copy the <b>transaction ID (TrxID)</b> from the confirmation message and enter it below.</li>
                </ol>
                <Field id="transactionId" label="Transaction ID (TrxID)" error={show('transactionId')}>
                  <input {...aria('transactionId')} autoComplete="off" autoCapitalize="characters" maxLength={20} placeholder="e.g. 9K7A2B3C4D" value={form.transactionId} onChange={set('transactionId')} />
                </Field>
                <small className="muted">The seller checks every payment by hand. Your order shows “payment pending” until it is verified, then it is confirmed.</small>
              </div>
            )}
            {serverError && <p className="alert error" role="alert">{serverError}</p>}
            <button className="btn lg desktop-only" disabled={placing}>{primary.label}</button>
          </form>
        )}

        <aside className="card summary" aria-label="Order summary">
          <h2>Order summary</h2>
          <ul className="summary-items">
            {items.map((i) => (
              <li key={`${i.productId}-${i.color}-${i.size}`}>
                {i.image && <img src={i.image} alt="" />}
                <span className="grow">
                  <span>{i.name}</span>
                  <small className="muted">{[i.color, i.size, `× ${i.quantity}`].filter(Boolean).join(' · ')}</small>
                </span>
                <span>{taka(i.price * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <hr />
          <div className="row-between"><span>Subtotal</span><span>{taka(subtotal)}</span></div>
          <div className="row-between"><span>Delivery</span><span>{delivery === null ? <small className="muted">Choose district</small> : taka(delivery)}</span></div>
          <div className="row-between total-row"><b>Total</b><b className="price big">{taka(total)}</b></div>
          <Link to="/cart" className="link-btn small-print">Edit cart</Link>
        </aside>
      </div>

      {/* mobile: total and the main button stay on screen */}
      <div className="checkout-bar">
        <div><small className="muted">Total</small><b>{taka(total)}</b></div>
        <button type="button" className="btn" onClick={primary.onClick} disabled={placing}>{stage === 'delivery' ? 'Continue' : placing ? 'Placing…' : 'Place order'}</button>
      </div>
    </div>
  );
}
