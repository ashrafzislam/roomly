// <model-viewer> wrapper that downloads the model-viewer library (and three.js) only when a
// 3D view is actually shown, so the first page load stays small.
import { useEffect, useRef, useState } from 'react';
import { loadModelViewer, STUDIO_HDRI } from '../lib3d.js';

// elRef (optional) receives the <model-viewer> element, e.g. to call activateAR()
export default function ModelViewer({ onLoad, elRef, children, ...props }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(() => !!window.customElements?.get('model-viewer'));

  useEffect(() => {
    if (!ready) loadModelViewer().then(() => setReady(true));
  }, [ready]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !onLoad) return;
    el.addEventListener('load', onLoad);
    return () => el.removeEventListener('load', onLoad);
  }, [onLoad, ready]);

  if (!ready) {
    return props.poster ? (
      <img className={props.className} src={props.poster} alt={props.alt || ''} style={{ objectFit: 'contain', ...props.style }} />
    ) : (
      <div className={`${props.className || ''} skeleton-block`} style={props.style} />
    );
  }
  return (
    // same studio HDRI as the product photos, so the 3D view matches the photo
    <model-viewer ref={(el) => { ref.current = el; if (elRef) elRef.current = el; }} environment-image={STUDIO_HDRI} tone-mapping="neutral" {...props}>
      {children}
    </model-viewer>
  );
}
