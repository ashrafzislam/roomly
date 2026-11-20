import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import ProductCard, { SkeletonCard } from '../components/ProductCard.jsx';

const SORTS = {
  newest: { label: 'Newest', fn: null }, // the API already returns newest first
  'price-asc': { label: 'Price: low to high', fn: (a, b) => a.price - b.price },
  'price-desc': { label: 'Price: high to low', fn: (a, b) => b.price - a.price },
};

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || 'All';
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'newest';

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState(params.get('q') || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // category and sort live in the URL, so a filtered shop page can be shared on Facebook
  function setParam(key, value, isDefault) {
    const next = new URLSearchParams(params);
    if (isDefault) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  }

  useEffect(() => {
    api('/products/categories').then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => {
      const q = new URLSearchParams({ search, category }).toString();
      api(`/products?${q}`)
        .then((p) => { setProducts(p); setError(''); })
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    }, 250); // wait until the user stops typing
    return () => clearTimeout(t);
  }, [search, category]);

  const sorted = useMemo(() => {
    const fn = SORTS[sort].fn;
    return fn ? [...products].sort(fn) : products;
  }, [products, sort]);

  return (
    <div className="page shop">
      <div className="page-head">
        <h1>Shop</h1>
        <p className="muted">
          {loading ? 'Loading…' : `${sorted.length} ${sorted.length === 1 ? 'product' : 'products'}`}
          {category !== 'All' && ` in ${category}`}
        </p>
      </div>

      <div className="filter-bar">
        <div className="filter-row">
          <input
            type="search"
            className="search-input"
            placeholder="Search products…"
            aria-label="Search products"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="sort-select"
            aria-label="Sort products"
            value={sort}
            onChange={(e) => setParam('sort', e.target.value, e.target.value === 'newest')}
          >
            {Object.entries(SORTS).map(([value, { label }]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div className="chips scroll-x" role="group" aria-label="Categories">
          {['All', ...categories].map((c) => (
            <button
              key={c}
              className={`chip ${c === category ? 'active' : ''}`}
              aria-pressed={c === category}
              onClick={() => setParam('category', c, c === 'All')}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="alert error">{error}</p>}
      {loading ? (
        <div className="grid">{Array.from({ length: 8 }, (_, i) => <SkeletonCard key={i} />)}</div>
      ) : sorted.length === 0 ? (
        <div className="empty card">
          <p>No products found{search && ` for “${search}”`}.</p>
          <button className="btn ghost small" onClick={() => { setSearch(''); setParam('category', 'All', true); }}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid">
          {sorted.map((p) => <ProductCard key={p._id} product={p} />)}
        </div>
      )}
    </div>
  );
}
