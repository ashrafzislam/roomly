// Add/remove a product from Compare. Round icon on cards; labelled pill on the product page.
import { useCompare } from '../context/CompareContext.jsx';
import { CompareIcon } from './Icons.jsx';

export default function CompareButton({ product, withLabel = false, className = '' }) {
  const { has, toggle } = useCompare();
  const on = has(product._id);
  return (
    <button
      type="button"
      className={`heart-btn compare-btn ${on ? 'on' : ''} ${withLabel ? 'labelled' : ''} ${className}`}
      aria-pressed={on}
      aria-label={withLabel ? undefined : on ? `Remove ${product.name} from compare` : `Add ${product.name} to compare`}
      title={on ? 'Remove from compare' : 'Compare'}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(product); }}
    >
      <CompareIcon width={18} height={18} />
      {withLabel && <span>{on ? 'Comparing' : 'Compare'}</span>}
    </button>
  );
}
