// Wishlist toggle (animated heart). Used on product cards (variant "float") and the product page.
import { useState } from 'react';
import { useWishlist } from '../context/WishlistContext.jsx';
import { HeartIcon } from './Icons.jsx';

export default function HeartButton({ product, className = '', withLabel = false }) {
  const { has, toggle } = useWishlist();
  const [pop, setPop] = useState(false);
  const on = has(product._id);

  function click(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!on) setPop(true);
    toggle(product);
  }

  return (
    <button
      type="button"
      className={`heart-btn ${on ? 'on' : ''} ${pop ? 'pop' : ''} ${className}`}
      aria-pressed={on}
      aria-label={withLabel ? undefined : on ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
      title={on ? 'Remove from wishlist' : 'Save to wishlist'}
      onClick={click}
      onAnimationEnd={() => setPop(false)}
    >
      <HeartIcon filled={on} width={20} height={20} />
      {withLabel && <span>{on ? 'Saved' : 'Save'}</span>}
    </button>
  );
}
