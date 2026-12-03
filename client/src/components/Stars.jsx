// Star rating display (read-only) and a keyboard-friendly star picker for the review form.
import { useId } from 'react';

const STAR = 'M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z';

export function Stars({ value = 0, size = 16, label }) {
  const id = `st${useId().replace(/[^\w-]/g, '')}`; // useId has characters that break url(#…)
  const pct = Math.max(0, Math.min(5, value)) / 5 * 100;
  return (
    <span className="stars" role="img" aria-label={label ?? `${value.toFixed(1)} out of 5 stars`} style={{ '--star': `${size}px` }}>
      <svg viewBox="0 0 120 24" width={size * 5} height={size} aria-hidden="true">
        <defs>
          {/* one gradient across all five stars (user space), so 3.5 fills three and a half stars */}
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="120" y2="0">
            <stop offset={`${pct}%`} stopColor="var(--star-on)" />
            <stop offset={`${pct}%`} stopColor="var(--star-off)" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={STAR} transform={`translate(${i * 24} 0)`} fill={`url(#${id})`} />
        ))}
      </svg>
    </span>
  );
}

// Compact "★ 4.6 (12)" for product cards. Nothing when there are no reviews.
export function RatingBadge({ avg, count }) {
  if (!count) return null;
  return (
    <span className="rating-badge" aria-label={`Rated ${avg} out of 5 from ${count} ${count === 1 ? 'review' : 'reviews'}`}>
      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d={STAR} fill="var(--star-on)" /></svg>
      <b>{Number(avg).toFixed(1)}</b>
      <span className="muted">({count})</span>
    </span>
  );
}

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

// Radio-group star picker: arrow keys change the value, each star is a labelled radio button
export function StarPicker({ value, onChange, name = 'rating' }) {
  return (
    <div className="star-picker" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className={n <= value ? 'on' : ''} title={WORDS[n]}>
          <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} />
          <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><path d={STAR} /></svg>
          <span className="sr-only">{n} {n === 1 ? 'star' : 'stars'}, {WORDS[n]}</span>
        </label>
      ))}
      <span className="star-word" aria-hidden="true">{WORDS[value] || 'Tap a star'}</span>
    </div>
  );
}
