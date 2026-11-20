import { Link } from 'react-router-dom';
import { taka } from '../api.js';

export default function ProductCard({ product }) {
  return (
    <Link to={`/product/${product._id}`} className="card product-card">
      <div className="thumb">
        {product.image ? <img src={product.image} alt={product.name} loading="lazy" /> : <span>◆</span>}
        {product.modelUrl && <span className="tag">3D</span>}
      </div>
      <div className="card-body">
        <small className="muted">{product.category}</small>
        <h3>{product.name}</h3>
        <div className="row-between">
          <strong className="price">{taka(product.price)}</strong>
          <small className={product.stock > 0 ? 'ok' : 'danger'}>
            {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
          </small>
        </div>
      </div>
    </Link>
  );
}
