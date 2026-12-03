// Reviews section on the product page: rating summary with 5→1 distribution bars, sorted list with
// "Load more", and a write/edit form for logged-in customers.
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Stars, StarPicker } from './Stars.jsx';

const PAGE = 6;
const dateFmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function ReviewForm({ productId, mine, onSaved, onCancel }) {
  const toast = useToast();
  const [rating, setRating] = useState(mine?.rating || 0);
  const [title, setTitle] = useState(mine?.title || '');
  const [body, setBody] = useState(mine?.body || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!rating) return setError('Please choose a star rating.');
    setBusy(true);
    setError('');
    try {
      const saved = await api(`/products/${productId}/reviews`, { method: 'POST', body: { rating, title, body } });
      toast(mine ? 'Your review was updated' : 'Thanks for your review!');
      onSaved(saved);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="review-form card" onSubmit={submit} noValidate>
      <h3>{mine ? 'Edit your review' : 'Write a review'}</h3>
      <StarPicker value={rating} onChange={(n) => { setRating(n); setError(''); }} />
      <label className="field">
        <span>Title <small className="muted">(optional)</small></span>
        <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="Sum it up in a few words" />
      </label>
      <label className="field">
        <span>Your review <small className="muted">(optional)</small></span>
        <textarea rows={4} value={body} maxLength={1000} onChange={(e) => setBody(e.target.value)} placeholder="How is the quality, size and colour?" />
        <small className="muted counter">{body.length}/1000</small>
      </label>
      {error && <p className="alert error" role="alert">{error}</p>}
      <div className="row-end">
        {onCancel && <button type="button" className="btn ghost small" onClick={onCancel}>Cancel</button>}
        <button className="btn small" disabled={busy}>{busy ? 'Saving…' : mine ? 'Update review' : 'Post review'}</button>
      </div>
    </form>
  );
}

function ReviewItem({ r, own, onDelete }) {
  return (
    <li className="review">
      <div className="review-head">
        <Stars value={r.rating} size={15} />
        {r.title && <b>{r.title}</b>}
      </div>
      {r.body && <p className="review-body">{r.body}</p>}
      <small className="review-meta">
        {r.user.name}{own && ' (you)'} · {dateFmt(r.createdAt)}
        {r.verified && <span className="verified-badge">✓ Verified purchase</span>}
        {own && <button type="button" className="link-btn danger" onClick={onDelete}>Delete</button>}
      </small>
    </li>
  );
}

export default function Reviews({ productId, onRatingChange }) {
  const { user } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const [sort, setSort] = useState('newest');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const [editing, setEditing] = useState(false);

  function load() {
    setError('');
    return api(`/products/${productId}/reviews?sort=${sort}&limit=${PAGE}&page=1`)
      .then(setData)
      .catch((e) => setError(e.message));
  }
  useEffect(() => { setData(null); load(); }, [productId, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  async function more() {
    setLoadingMore(true);
    try {
      const next = await api(`/products/${productId}/reviews?sort=${sort}&limit=${PAGE}&page=${data.page + 1}`);
      setData((d) => ({ ...next, items: [...d.items, ...next.items.filter((x) => !d.items.some((y) => y._id === x._id))] }));
    } catch (e) {
      toast(e.message, { type: 'error' });
    } finally {
      setLoadingMore(false);
    }
  }

  async function saved() {
    setEditing(false);
    await load();
  }
  useEffect(() => { if (data) onRatingChange?.(data.summary); }, [data?.summary?.count, data?.summary?.average]); // eslint-disable-line react-hooks/exhaustive-deps

  async function remove(id) {
    try {
      await api(`/reviews/${id}`, { method: 'DELETE' });
      toast('Your review was deleted');
      await load();
    } catch (e) {
      toast(e.message, { type: 'error' });
    }
  }

  if (error && !data) {
    return <p className="alert error">Reviews could not be loaded. <button className="link-btn" onClick={load}>Try again</button></p>;
  }
  if (!data) {
    return (
      <div className="reviews" aria-busy="true">
        <div className="review-summary card skeleton-block" style={{ height: 180 }} />
      </div>
    );
  }

  const { summary, items, total, mine } = data;
  const max = Math.max(1, ...Object.values(summary.distribution));
  const canWrite = user?.role === 'customer';

  return (
    <div className="reviews">
      <div className="review-summary card">
        <div className="review-score">
          {summary.count ? <strong>{summary.average.toFixed(1)}</strong> : <b className="no-rating">No ratings yet</b>}
          <Stars value={summary.average} size={18} />
          <small className="muted">{summary.count} {summary.count === 1 ? 'review' : 'reviews'}</small>
        </div>
        <ul className="dist" aria-label="Rating distribution">
          {[5, 4, 3, 2, 1].map((n) => {
            const c = summary.distribution[n] || 0;
            return (
              <li key={n}>
                <span>{n}★</span>
                <span className="dist-bar" aria-hidden="true"><i style={{ width: `${(c / max) * 100}%` }} /></span>
                <span className="dist-count" aria-label={`${c} ${n}-star ${c === 1 ? 'review' : 'reviews'}`}>{c}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="reviews-main">
      {canWrite && (mine && !editing ? (
        <div className="your-review card">
          <div className="row-between">
            <h3>Your review</h3>
            <button className="btn ghost small" onClick={() => setEditing(true)}>Edit</button>
          </div>
          <ul className="review-list"><ReviewItem r={mine} own onDelete={() => remove(mine._id)} /></ul>
        </div>
      ) : (
        <ReviewForm productId={productId} mine={mine} onSaved={saved} onCancel={mine ? () => setEditing(false) : null} />
      ))}
      {!user && (
        <p className="card review-login">
          <Link to="/login" state={{ from: location.pathname }}>Log in</Link> to write a review.
        </p>
      )}
      {user && user.role !== 'customer' && <p className="small-print">Reviews are written by customers.</p>}

      {total === 0 ? (
        <p className="empty card">No reviews yet. {canWrite ? 'Be the first to review this product.' : 'Be the first to review.'}</p>
      ) : (
        <>
          <div className="row-between review-tools">
            <b>{total} {total === 1 ? 'review' : 'reviews'}</b>
            <select aria-label="Sort reviews" value={sort} onChange={(e) => setSort(e.target.value)} className="sort-select small">
              <option value="newest">Newest</option>
              <option value="highest">Highest rated</option>
              <option value="lowest">Lowest rated</option>
            </select>
          </div>
          <ul className="review-list">
            {items.map((r) => <ReviewItem key={r._id} r={r} own={mine?._id === r._id} onDelete={() => remove(r._id)} />)}
          </ul>
          {items.length < total && (
            <div className="load-more">
              <button className="btn ghost small" onClick={more} disabled={loadingMore}>{loadingMore ? 'Loading…' : 'More reviews'}</button>
            </div>
          )}
        </>
      )}
      </div>
    </div>
  );
}
