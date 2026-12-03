// /compare: up to 3 products side by side. Highlights the cheapest and the best rated.
// On phones the table scrolls sideways; the row names stay visible (sticky first column).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, taka } from '../api.js';
import { useCompare } from '../context/CompareContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ProductImage from '../components/ProductImage.jsx';
import { Stars } from '../components/Stars.jsx';
import { CompareIcon } from '../components/Icons.jsx';
import { modelSrc } from '../media.js';
import { checkFit, FIT_LABEL, fmtLen, hasSize, loadSpace } from '../fit.js';

export default function Compare() {
  const { list, remove, clear } = useCompare();
  const { addItem, items: cart } = useCart();
  const toast = useToast();
  const [products, setProducts] = useState(null);
  const [error, setError] = useState('');
  const [space, setSpace] = useState(loadSpace);
  const key = list.map((x) => x._id).join(',');

  useEffect(() => {
    const onSpace = () => setSpace(loadSpace());
    window.addEventListener('roomly-space', onSpace);
    return () => window.removeEventListener('roomly-space', onSpace);
  }, []);

  useEffect(() => {
    if (!key) return setProducts([]);
    setError('');
    api(`/products?ids=${key}&page=1&limit=3`)
      .then((r) => {
        const byId = new Map(r.items.map((p) => [p._id, p]));
        const found = key.split(',').map((id) => byId.get(id)).filter(Boolean);
        // drop products that were deleted since they were picked
        key.split(',').filter((id) => !byId.has(id)).forEach(remove);
        setProducts(found);
      })
      .catch((e) => setError(e.message));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  function addToCart(p) {
    const inCart = cart.filter((i) => i.productId === p._id).reduce((s, i) => s + i.quantity, 0);
    if (inCart + 1 > p.stock) return toast(`Only ${p.stock} available`, { type: 'error' });
    addItem(p, { color: p.colors?.[0], size: p.sizes?.[0], quantity: 1 });
    toast(`${p.name} added to cart`, { action: { label: 'View cart', to: '/cart' } });
  }

  if (error) return <div className="page center"><p className="alert error">Products could not be loaded. {error}</p></div>;
  if (products === null) {
    return <div className="page" aria-busy="true"><div className="card skeleton-block" style={{ height: 420 }} /></div>;
  }
  if (products.length === 0) {
    return (
      <div className="page narrow">
        <div className="empty card">
          <span className="empty-icon" aria-hidden="true"><CompareIcon width={30} height={30} /></span>
          <h2>Nothing to compare yet</h2>
          <p className="muted">Tap “Compare” on up to 3 products to see their price, size and rating side by side.</p>
          <Link to="/shop" className="btn">Browse products</Link>
        </div>
      </div>
    );
  }

  const several = products.length > 1;
  const cheapest = several ? Math.min(...products.map((p) => p.price)) : null;
  const rated = products.filter((p) => p.ratingCount > 0);
  const bestRating = several && rated.length ? Math.max(...rated.map((p) => p.ratingAvg)) : null;
  const isCheapest = (p) => several && p.price === cheapest;
  const isBest = (p) => bestRating !== null && p.ratingCount > 0 && p.ratingAvg === bestRating;
  const unit = space?.unit || 'cm';

  const rows = [
    ['Price', (p) => <><b className="price">{taka(p.price)}</b>{isCheapest(p) && <span className="best-tag">Lowest price</span>}</>],
    ['Rating', (p) => (p.ratingCount
      ? <><span className="cmp-rating"><Stars value={p.ratingAvg} size={14} /> {p.ratingAvg.toFixed(1)} <small className="muted">({p.ratingCount})</small></span>{isBest(p) && <span className="best-tag">Best rated</span>}</>
      : <span className="muted">No reviews yet</span>)],
    ['Size (W × D × H)', (p) => (hasSize(p) ? `${fmtLen(p.size.w, unit)} × ${fmtLen(p.size.d, unit)} × ${fmtLen(p.size.h, unit)}` : <span className="muted">Not given</span>)],
    ...(space ? [[`Fits your space (${fmtLen(space.w, unit)} × ${fmtLen(space.d, unit)}${space.h ? ` × ${fmtLen(space.h, unit)}` : ''})`, (p) => {
      if (!hasSize(p)) return <span className="muted">Size unknown</span>;
      const f = checkFit(p.size, space);
      return <span className={`fit-pill ${f.status}`}>{FIT_LABEL[f.status]}</span>;
    }]] : []),
    ['Category', (p) => p.category],
    ['Colours', (p) => (p.colors?.length ? p.colors.join(', ') : <span className="muted">—</span>)],
    ['Stock', (p) => <span className={p.stock <= 0 ? 'danger' : p.stock <= 3 ? 'warn' : 'ok'}>{p.stock <= 0 ? 'Out of stock' : p.stock <= 3 ? `Only ${p.stock} left` : 'In stock'}</span>],
    ['3D & AR', (p) => (modelSrc(p) ? <span className="ok">✓ 3D view{p.arModelUrl || p.iosModelUrl ? ' and AR' : ''}</span> : <span className="muted">Photos only</span>)],
  ];

  return (
    <div className="page compare-page">
      <div className="page-head">
        <div>
          <h1>Compare</h1>
          <p className="muted">{products.length} of 3 products{!several && ' · add one more to compare'}</p>
        </div>
        <div className="row-end">
          <button type="button" className="btn ghost small" onClick={clear}>Clear all</button>
          <Link to="/shop" className="btn small">Add products</Link>
        </div>
      </div>
      {!space && <p className="small-print compare-tip">Tip: enter your free space in “Will it fit?” on any product page to see which ones fit.</p>}

      <div className="compare-scroll" tabIndex={0} role="region" aria-label="Comparison table, scroll sideways on small screens">
        <table className="compare-table" style={{ '--cols': products.length }}>
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Feature</span></th>
              {products.map((p) => (
                <th scope="col" key={p._id}>
                  <div className="cmp-head">
                    <button type="button" className="tray-remove cmp-remove" onClick={() => remove(p._id)} aria-label={`Remove ${p.name} from compare`}>✕</button>
                    <Link to={`/product/${p._id}`} className="cmp-photo"><ProductImage product={p} loading="lazy" /></Link>
                    <Link to={`/product/${p._id}`} className="cmp-name">{p.name}</Link>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, cell]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {products.map((p) => <td key={p._id} className={(label === 'Price' && isCheapest(p)) || (label === 'Rating' && isBest(p)) ? 'best' : ''}>{cell(p)}</td>)}
              </tr>
            ))}
            <tr>
              <th scope="row"><span className="sr-only">Add to cart</span></th>
              {products.map((p) => (
                <td key={p._id}>
                  <button type="button" className="btn small full" disabled={p.stock <= 0} onClick={() => addToCart(p)}>{p.stock <= 0 ? 'Out of stock' : 'Add to cart'}</button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
