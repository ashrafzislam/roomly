// Shop: search, sort and filters (category, price, rating, in stock, colour, 3D/AR). Filtering and sorting run on
// the server. Everything lives in the URL, so a filtered page can be shared on Facebook or bookmarked.
// Desktop: filter sidebar. Mobile: a "Filters" button opens a bottom sheet.
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, taka } from '../api.js';
import ProductCard, { SkeletonCard } from '../components/ProductCard.jsx';
import { CloseIcon, FilterIcon, SearchIcon } from '../components/Icons.jsx';

const PAGE_SIZE = 24;
const SORTS = {
  relevance: 'Relevance',
  newest: 'Newest',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
  rating: 'Top rated',
};
const RATINGS = [['', 'Any rating'], ['4', '4★ & up'], ['3', '3★ & up']];

function useDebounced(value, ms) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function Filters({ prefix, f, update, categories, totalAll, result, minInput, maxInput, setMinInput, setMaxInput }) {
  const colorList = result.colors || [];
  const toggleColor = (name) => {
    const set = new Set(f.colors.map((c) => c.toLowerCase()));
    const next = set.has(name.toLowerCase()) ? f.colors.filter((c) => c.toLowerCase() !== name.toLowerCase()) : [...f.colors, name];
    update({ color: next.join(',') });
  };
  return (
    <div className="filters">
      <fieldset>
        <legend>Category</legend>
        <ul className="filter-cats">
          {[{ name: 'All', count: totalAll }, ...categories].map((c) => (
            <li key={c.name}>
              <button type="button" className={c.name === f.category ? 'active' : ''} aria-pressed={c.name === f.category} onClick={() => update({ category: c.name })}>
                <span>{c.name === 'All' ? 'All products' : c.name}</span> <small>{c.count}</small>
              </button>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset>
        <legend>Price (৳)</legend>
        <div className="price-inputs">
          <label><span className="sr-only">Minimum price</span>
            <input type="number" inputMode="numeric" min="0" placeholder="Min" value={minInput} onChange={(e) => setMinInput(e.target.value)} />
          </label>
          <span aria-hidden="true">–</span>
          <label><span className="sr-only">Maximum price</span>
            <input type="number" inputMode="numeric" min="0" placeholder="Max" value={maxInput} onChange={(e) => setMaxInput(e.target.value)} />
          </label>
        </div>
        {result.priceRange.max > 0 && <small className="muted">From {taka(result.priceRange.min)} to {taka(result.priceRange.max)}</small>}
      </fieldset>

      <fieldset>
        <legend>Rating</legend>
        {RATINGS.map(([value, label]) => (
          <label key={label} className="check">
            <input type="radio" name={`${prefix}-rating`} checked={f.rating === value} onChange={() => update({ rating: value })} /> {label}
          </label>
        ))}
      </fieldset>

      <fieldset>
        <legend>Availability</legend>
        <label className="check"><input type="checkbox" checked={f.inStock} onChange={(e) => update({ stock: e.target.checked ? '1' : '' })} /> In stock only</label>
        <label className="check"><input type="checkbox" checked={f.has3d} onChange={(e) => update({ ar: e.target.checked ? '1' : '' })} /> 3D / AR view only</label>
      </fieldset>

      {(colorList.length > 0 || f.colors.length > 0) && (
        <fieldset>
          <legend>Colour</legend>
          <div className="chips">
            {[...colorList, ...f.colors.filter((c) => !colorList.some((x) => x.name.toLowerCase() === c.toLowerCase())).map((name) => ({ name, count: 0 }))].map((c) => {
              const on = f.colors.some((x) => x.toLowerCase() === c.name.toLowerCase());
              return (
                <button key={c.name} type="button" className={`chip small ${on ? 'active' : ''}`} aria-pressed={on} onClick={() => toggleColor(c.name)}>
                  {c.name} <span className="chip-count">{c.count}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
    </div>
  );
}

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const f = {
    category: params.get('category') || 'All',
    sort: SORTS[params.get('sort')] ? params.get('sort') : 'relevance',
    q: params.get('q') || '',
    min: params.get('min') || '',
    max: params.get('max') || '',
    rating: ['3', '4'].includes(params.get('rating')) ? params.get('rating') : '',
    inStock: params.get('stock') === '1',
    has3d: params.get('ar') === '1',
    colors: (params.get('color') || '').split(',').filter(Boolean),
  };

  const [search, setSearch] = useState(f.q);
  const [minInput, setMinInput] = useState(f.min);
  const [maxInput, setMaxInput] = useState(f.max);
  const debouncedSearch = useDebounced(search, 300);
  const debouncedMin = useDebounced(minInput, 600);
  const debouncedMax = useDebounced(maxInput, 600);

  const [categories, setCategories] = useState([]);
  const [result, setResult] = useState({ items: [], total: 0, page: 1, pages: 1, priceRange: { min: 0, max: 0 }, colors: [] });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [retry, setRetry] = useState(0);
  const request = useRef(0);
  const drawerRef = useRef(null);
  const openerRef = useRef(null);

  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === '' || value === null || (key === 'category' && value === 'All') || (key === 'sort' && value === 'relevance')) next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { replace: true });
  }

  useEffect(() => { if (debouncedSearch.trim() !== f.q) update({ q: debouncedSearch.trim() }); }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const clean = (v) => (v === '' ? '' : String(Math.max(0, Math.round(Number(v)) || 0)));
    if (clean(debouncedMin) !== f.min || clean(debouncedMax) !== f.max) update({ min: clean(debouncedMin), max: clean(debouncedMax) });
  }, [debouncedMin, debouncedMax]); // eslint-disable-line react-hooks/exhaustive-deps
  // URL changed from outside (back button, a link): keep the inputs in step
  useEffect(() => { setSearch((s) => (s.trim() === f.q ? s : f.q)); setMinInput(f.min); setMaxInput(f.max); }, [f.q, f.min, f.max]);

  useEffect(() => { api('/products/categories?counts=1').then(setCategories).catch(() => {}); }, []);

  const query = (page) => {
    const q = { search: f.q, category: f.category, sort: f.sort, minPrice: f.min, maxPrice: f.max, page, limit: PAGE_SIZE };
    if (f.rating) q.minRating = f.rating;
    if (f.inStock) q.inStock = '1';
    if (f.has3d) q.has3d = '1';
    if (f.colors.length) q.color = f.colors.join(',');
    return new URLSearchParams(q).toString();
  };
  const key = params.toString();

  useEffect(() => {
    const id = ++request.current;
    setLoading(true);
    api(`/products?${query(1)}`)
      .then((r) => { if (id === request.current) { setResult(r); setError(''); } })
      .catch((e) => id === request.current && setError(e.message))
      .finally(() => id === request.current && setLoading(false));
  }, [key, retry]); // eslint-disable-line react-hooks/exhaustive-deps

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
    const next = new URLSearchParams();
    if (params.get('sort')) next.set('sort', params.get('sort'));
    setParams(next, { replace: true });
  }

  // bottom sheet: Escape closes, focus moves in and back, page doesn't scroll behind it
  useEffect(() => {
    if (!drawer) return;
    document.body.classList.add('menu-lock');
    drawerRef.current?.querySelector('button, input')?.focus();
    const onKey = (e) => e.key === 'Escape' && setDrawer(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('menu-lock');
      window.removeEventListener('keydown', onKey);
      openerRef.current?.focus();
    };
  }, [drawer]);

  const totalAll = categories.reduce((s, c) => s + c.count, 0);
  const { items, total } = result;

  const chips = [
    f.q && ['q', `“${f.q}”`, () => { setSearch(''); update({ q: '' }); }],
    f.category !== 'All' && ['category', f.category, () => update({ category: 'All' })],
    (f.min || f.max) && ['price', `${f.min ? taka(Number(f.min)) : '৳0'} – ${f.max ? taka(Number(f.max)) : 'any'}`, () => { setMinInput(''); setMaxInput(''); update({ min: '', max: '' }); }],
    f.rating && ['rating', `${f.rating}★ & up`, () => update({ rating: '' })],
    f.inStock && ['stock', 'In stock', () => update({ stock: '' })],
    f.has3d && ['ar', '3D / AR', () => update({ ar: '' })],
    ...f.colors.map((c) => [`color-${c}`, c, () => update({ color: f.colors.filter((x) => x !== c).join(',') })]),
  ].filter(Boolean);
  const filterCount = chips.filter(([k]) => k !== 'q').length;

  const filterProps = { f, update, categories, totalAll, result, minInput, maxInput, setMinInput, setMaxInput };

  return (
    <div className="page shop">
      <div className="page-head">
        <h1>Shop</h1>
      </div>

      <div className="shop-layout">
        <aside className="shop-sidebar" aria-label="Filters">
          <Filters prefix="side" {...filterProps} />
        </aside>

        <div className="shop-main">
          <div className="shop-toolbar">
            <label className="search-box">
              <SearchIcon width={18} height={18} />
              <span className="sr-only">Search products</span>
              <input type="search" placeholder="Search products…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </label>
            <button type="button" ref={openerRef} className="btn ghost filters-btn" onClick={() => setDrawer(true)} aria-haspopup="dialog" aria-expanded={drawer}>
              <FilterIcon width={18} height={18} /> Filters{filterCount > 0 && <span className="count-dot">{filterCount}</span>}
            </button>
            <label className="sort-box">
              <span className="sr-only">Sort by</span>
              <select value={f.sort} onChange={(e) => update({ sort: e.target.value })}>
                {Object.entries(SORTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>

          <div className="shop-status">
            <p aria-live="polite"><b>{loading ? '…' : total}</b> {total === 1 ? 'product' : 'products'}</p>
            {chips.length > 0 && (
              <ul className="active-chips" aria-label="Active filters">
                {chips.map(([k, label, remove]) => (
                  <li key={k}><button type="button" className="active-chip" onClick={remove} aria-label={`Remove filter: ${label}`}>{label} <CloseIcon width={12} height={12} /></button></li>
                ))}
                <li><button type="button" className="link-btn" onClick={clearAll}>Clear all</button></li>
              </ul>
            )}
          </div>

          {error && <p className="alert error" role="alert">Products could not be loaded. {error} <button className="link-btn" onClick={() => setRetry((n) => n + 1)}>Try again</button></p>}
          {loading ? (
            <div className="grid">{Array.from({ length: 8 }, (_, i) => <SkeletonCard key={i} />)}</div>
          ) : items.length === 0 ? (
            <div className="empty card">
              <span className="empty-icon" aria-hidden="true"><SearchIcon width={28} height={28} /></span>
              <h2>No products match{f.q && ` “${f.q}”`}</h2>
              <p className="muted">
                {chips.length > 1 ? 'Try removing a filter, or ' : 'Try '}a shorter search word. You can also ask the shop assistant (bottom right) in English or Bangla.
              </p>
              {chips.length > 0 && <button className="btn" onClick={clearAll}>Clear all filters</button>}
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
      </div>

      {/* mobile filter bottom sheet */}
      <div className={`sheet-backdrop ${drawer ? 'open' : ''}`} onClick={() => setDrawer(false)} aria-hidden="true" />
      <div ref={drawerRef} className={`filter-sheet ${drawer ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label="Filters" inert={!drawer ? true : undefined}>
        <div className="sheet-head">
          <h2>Filters</h2>
          <button type="button" className="icon-btn" onClick={() => setDrawer(false)} aria-label="Close filters"><CloseIcon /></button>
        </div>
        <div className="sheet-body"><Filters prefix="sheet" {...filterProps} /></div>
        <div className="sheet-foot">
          <button type="button" className="btn ghost" onClick={clearAll} disabled={!chips.length}>Clear all</button>
          <button type="button" className="btn" onClick={() => setDrawer(false)}>{loading ? 'Loading…' : `Show ${total} ${total === 1 ? 'product' : 'products'}`}</button>
        </div>
      </div>
    </div>
  );
}
