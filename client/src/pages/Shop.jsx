import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, taka } from '../api.js';
import ProductCard, { SkeletonCard } from '../components/ProductCard.jsx';

const PAGE_SIZE = 24;
const SORTS = {
  newest: 'Newest',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
  rating: 'Top rated',
};

// Waits until the user stops typing
function useDebounced(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export default function Shop() {
  const [params, setParams] = useSearchParams();
  // filters live in the URL, so a filtered shop page can be shared on Facebook
  const category = params.get('category') || 'All';
  const sort = SORTS[params.get('sort')] ? params.get('sort') : 'newest';
  const q = params.get('q') || '';
  const min = params.get('min') || '';
  const max = params.get('max') || '';
  const rating4 = params.get('rating') === '4';

  const [search, setSearch] = useState(q);
  const [minInput, setMinInput] = useState(min);
  const [maxInput, setMaxInput] = useState(max);
  const debouncedSearch = useDebounced(search, 300);
  const debouncedMin = useDebounced(minInput, 600);
  const debouncedMax = useDebounced(maxInput, 600);

  const [categories, setCategories] = useState([]);
  const [result, setResult] = useState({ items: [], total: 0, page: 1, pages: 1, priceRange: { min: 0, max: 0 } });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);
  const chipsRef = useRef(null);

  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === '' || value === null || (key === 'category' && value === 'All') || (key === 'sort' && value === 'newest')) next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  }

  // typed values -> URL (after a short pause)
  useEffect(() => { if (debouncedSearch.trim() !== q) update({ q: debouncedSearch.trim() }); }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const clean = (v) => (v === '' ? '' : String(Math.max(0, Math.round(Number(v)) || 0)));
    if (clean(debouncedMin) !== min || clean(debouncedMax) !== max) update({ min: clean(debouncedMin), max: clean(debouncedMax) });
  }, [debouncedMin, debouncedMax]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api('/products/categories?counts=1').then(setCategories).catch(() => {});
  }, []);

  const query = (page) =>
    new URLSearchParams({ search: q, category, sort, minPrice: min, maxPrice: max, ...(rating4 ? { minRating: 4 } : {}), page, limit: PAGE_SIZE }).toString();

  // first page whenever a filter changes
  useEffect(() => {
    const id = ++request.current;
    setLoading(true);
    api(`/products?${query(1)}`)
      .then((r) => { if (id === request.current) { setResult(r); setError(''); } })
      .catch((e) => id === request.current && setError(e.message))
      .finally(() => id === request.current && setLoading(false));
  }, [q, category, sort, min, max, rating4]); // eslint-disable-line react-hooks/exhaustive-deps

  function loadMore() {
    const id = request.current;
    setLoadingMore(true);
    api(`/products?${query(result.page + 1)}`)
      .then((r) => {
        if (id !== request.current) return;
        setResult((prev) => {
          const seen = new Set(prev.items.map((p) => p._id));
          return { ...r, items: [...prev.items, ...r.items.filter((p) => !seen.has(p._id))] };
        });
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoadingMore(false));
  }

  function clearAll() {
    setSearch(''); setMinInput(''); setMaxInput('');
    setParams(new URLSearchParams(), { replace: true });
  }

  // scroll the selected category chip into view (e.g. when the page opens with ?category=Kitchen)
  useEffect(() => {
    const row = chipsRef.current;
    const chip = row?.querySelector('.chip.active');
    if (row && chip) row.scrollTo({ left: chip.offsetLeft - row.offsetLeft - 16, behavior: 'smooth' });
  }, [category, categories]);

  const totalAll = categories.reduce((s, c) => s + c.count, 0);
  const { items, total, priceRange } = result;
  const filtered = q || min || max || rating4 || category !== 'All';

  return (
    <div className="page shop">
      <div className="page-head">
        <h1>Shop</h1>
        <p className="muted" aria-live="polite">
          {loading ? 'Loading…' : `${total} ${total === 1 ? 'product' : 'products'}`}
          {category !== 'All' && ` in ${category}`}
          {filtered && <> · <button className="link-btn" onClick={clearAll}>Clear filters</button></>}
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
          <select className="sort-select" aria-label="Sort products" value={sort} onChange={(e) => update({ sort: e.target.value })}>
            {Object.entries(SORTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="filter-row price-row">
          <span className="price-label">
            Price ৳{priceRange.max > 0 && <small className="muted"> ({priceRange.min.toLocaleString('en-IN')}–{priceRange.max.toLocaleString('en-IN')})</small>}
          </span>
          <input
            type="number" inputMode="numeric" min="0" className="price-input" aria-label="Minimum price"
            placeholder="Min"
            value={minInput} onChange={(e) => setMinInput(e.target.value)}
          />
          <span aria-hidden="true">–</span>
          <input
            type="number" inputMode="numeric" min="0" className="price-input" aria-label="Maximum price"
            placeholder="Max"
            value={maxInput} onChange={(e) => setMaxInput(e.target.value)}
          />
          <button type="button" className={`chip small ${rating4 ? 'active' : ''}`} aria-pressed={rating4} onClick={() => update({ rating: rating4 ? '' : '4' })}>
            4★ &amp; up
          </button>
        </div>
        <div className="chips scroll-x" role="group" aria-label="Categories" ref={chipsRef}>
          {[{ name: 'All', count: totalAll }, ...categories].map((c) => (
            <button
              key={c.name}
              className={`chip ${c.name === category ? 'active' : ''}`}
              aria-pressed={c.name === category}
              onClick={() => update({ category: c.name })}
            >
              {c.name} <span className="chip-count">{c.count}</span>
            </button>
          ))}
        </div>
      </div>

      {error && <p className="alert error">{error}</p>}
      {loading ? (
        <div className="grid">{Array.from({ length: 8 }, (_, i) => <SkeletonCard key={i} />)}</div>
      ) : items.length === 0 ? (
        <div className="empty card">
          <p>
            No products found{q && ` for “${q}”`}
            {(min || max) && ` between ${taka(Number(min) || 0)} and ${max ? taka(Number(max)) : 'any price'}`}.
          </p>
          <button className="btn ghost small" onClick={clearAll}>Clear filters</button>
        </div>
      ) : (
        <>
          <div className="grid">
            {items.map((p) => <ProductCard key={p._id} product={p} />)}
          </div>
          <div className="load-more">
            <small className="muted">Showing {items.length} of {total}</small>
            {items.length < total && (
              <button className="btn ghost" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? 'Loading…' : `Load more (${Math.min(PAGE_SIZE, total - items.length)})`}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
