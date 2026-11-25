// Which files to show for a product. Optimised copies (product.media) win over the original URLs.
export const modelSrc = (p) => p?.media?.model || p?.modelUrl || '';
export const photoSrc = (p) => p?.media?.photo || p?.image || '';
export const thumbSrc = (p) => p?.media?.thumb || p?.media?.photo || p?.image || '';

// All product photos for the gallery: [{ photo (1200px), thumb (600px) }], main photo first
export function galleryOf(p) {
  const list = [];
  if (p?.media?.photo) list.push({ photo: p.media.photo, thumb: p.media.thumb || p.media.photo });
  for (const g of p?.media?.gallery || []) if (g?.photo) list.push({ photo: g.photo, thumb: g.thumb || g.photo });
  if (!list.length && p?.image) list.push({ photo: p.image, thumb: p.image });
  return list;
}

// <img> props with a srcset when both sizes exist: <img {...imgProps(p, '(max-width: 560px) 50vw, 300px')} />
export function imgProps(p, sizes = '(max-width: 560px) 50vw, 320px') {
  if (p?.media?.photo && p?.media?.thumb) {
    return { src: p.media.thumb, srcSet: `${p.media.thumb} 600w, ${p.media.photo} 1200w`, sizes };
  }
  return { src: photoSrc(p) };
}

// Image candidates for <ProductImage>, best first. If one fails to load, the next one is tried.
export function imageSources(p, { sizes, large } = {}) {
  const out = [];
  const seen = new Set();
  const add = (props) => { if (props.src && !seen.has(props.src)) { seen.add(props.src); out.push(props); } };
  if (p?.media?.photo && p?.media?.thumb) {
    add(large ? { src: p.media.photo } : { src: p.media.thumb, srcSet: `${p.media.thumb} 600w, ${p.media.photo} 1200w`, sizes: sizes || '(max-width: 560px) 50vw, 320px' });
  }
  add({ src: large ? p?.media?.photo : p?.media?.thumb });
  add({ src: p?.media?.photo });
  for (const g of p?.media?.gallery || []) add({ src: large ? g.photo : g.thumb || g.photo });
  add({ src: p?.image });
  return out;
}
