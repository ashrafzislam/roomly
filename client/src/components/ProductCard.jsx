import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { taka } from '../api.js';
import ModelViewer from './ModelViewer.jsx';
import { canHover, loadModelViewer } from '../lib3d.js';
import { imgProps, modelSrc } from '../media.js';

const HOVER_DELAY = 350; // ms the mouse must rest on a card before the 3D model loads

export default function ProductCard({ product }) {
  const [preview, setPreview] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const timer = useRef();
  const has3D = Boolean(modelSrc(product));

  // Live 3D preview only on desktops with a mouse, so phones never download models from the grid
  function startPreview() {
    if (!canHover || !has3D) return;
    loadModelViewer();
    timer.current = setTimeout(() => setPreview(true), HOVER_DELAY);
  }
  function stopPreview() {
    clearTimeout(timer.current);
    setPreview(false);
    setModelReady(false);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  const onModelLoad = useCallback(() => setModelReady(true), []);

  const outOfStock = product.stock <= 0;

  return (
    <Link
      to={`/product/${product._id}`}
      className="card product-card"
      onMouseEnter={startPreview}
      onMouseLeave={stopPreview}
    >
      <div className="thumb">
        {product.image || product.media?.photo ? (
          <img {...imgProps(product)} alt={product.name} loading="lazy" className={modelReady ? 'hidden' : ''} />
        ) : (
          <span className="thumb-empty" aria-hidden="true">◆</span>
        )}
        {preview && (
          <ModelViewer
            className={`thumb-3d ${modelReady ? 'visible' : ''}`}
            src={modelSrc(product)}
            alt={`${product.name} 3D preview`}
            auto-rotate
            auto-rotate-delay="0"
            rotation-per-second="45deg"
            interaction-prompt="none"
            disable-zoom
            shadow-intensity="0.8"
            onLoad={onModelLoad}
          />
        )}
        {has3D && <span className="tag">3D</span>}
        {preview && !modelReady && <span className="thumb-loading" aria-hidden="true" />}
      </div>
      <div className="card-body">
        <small className="eyebrow">{product.category}</small>
        <h3>{product.name}</h3>
        <div className="row-between">
          <strong className="price">{taka(product.price)}</strong>
          <small className={outOfStock ? 'danger' : product.stock <= 3 ? 'warn' : 'ok'}>
            {outOfStock ? 'Out of stock' : product.stock <= 3 ? `Only ${product.stock} left` : 'In stock'}
          </small>
        </div>
      </div>
    </Link>
  );
}

export function SkeletonCard() {
  return (
    <div className="card product-card skeleton" aria-hidden="true">
      <div className="thumb skeleton-block" />
      <div className="card-body">
        <div className="skeleton-line short" />
        <div className="skeleton-line" />
        <div className="skeleton-line half" />
      </div>
    </div>
  );
}
