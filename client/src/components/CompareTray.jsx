// Slides up from the bottom when at least one product is picked for Compare.
import { Link, useLocation } from 'react-router-dom';
import { useCompare, MAX_COMPARE } from '../context/CompareContext.jsx';
import { CloseIcon } from './Icons.jsx';

const HIDDEN_ON = ['/compare', '/checkout', '/cart', '/login', '/register'];

export default function CompareTray() {
  const { list, remove, clear } = useCompare();
  const { pathname } = useLocation();
  const visible = list.length > 0 && !HIDDEN_ON.includes(pathname) && !pathname.startsWith('/seller') && !pathname.startsWith('/order');

  return (
    <aside className={`compare-tray ${visible ? 'open' : ''}`} aria-label="Products to compare" aria-hidden={!visible} inert={!visible ? true : undefined}>
      <ul className="tray-items">
        {Array.from({ length: MAX_COMPARE }, (_, i) => list[i]).map((p, i) =>
          p ? (
            <li key={p._id} className="tray-item">
              {p.thumb ? <img src={p.thumb} alt="" /> : <span className="img-placeholder" />}
              <button type="button" className="tray-remove" onClick={() => remove(p._id)} aria-label={`Remove ${p.name} from compare`}>
                <CloseIcon width={12} height={12} />
              </button>
              <span className="sr-only">{p.name}</span>
            </li>
          ) : (
            <li key={`empty-${i}`} className="tray-item empty" aria-hidden="true">+</li>
          )
        )}
      </ul>
      <div className="tray-actions">
        <button type="button" className="link-btn small-print" onClick={clear}>Clear</button>
        {list.length < 2 ? (
          <span className="small-print tray-hint">Pick {2 - list.length} more</span>
        ) : null}
        <Link to="/compare" className="btn small">Compare ({list.length})</Link>
      </div>
    </aside>
  );
}
