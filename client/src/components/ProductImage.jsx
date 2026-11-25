// Product photo that never shows a broken image.
// Tries, in order: the optimised photo (with srcset) → the gallery photos → the original image URL → a placeholder.
import { useEffect, useMemo, useState } from 'react';
import { imageSources } from '../media.js';

export default function ProductImage({ product, sizes, className = '', alt, large = false, ...rest }) {
  const sources = useMemo(() => imageSources(product, { sizes, large }), [product, sizes, large]);
  const [index, setIndex] = useState(0);
  useEffect(() => setIndex(0), [sources]);

  const current = sources[index];
  if (!current) {
    return (
      <span className={`img-placeholder ${className}`} role="img" aria-label={alt ?? product?.name ?? 'No photo'}>
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M12 2 3 7v10l9 5 9-5V7l-9-5Z" /><path d="m3 7 9 5 9-5M12 12v10" />
        </svg>
      </span>
    );
  }
  return (
    <img
      key={current.src}
      {...current}
      {...rest}
      className={className}
      alt={alt ?? product?.name ?? ''}
      onError={() => setIndex((i) => i + 1)}
    />
  );
}
