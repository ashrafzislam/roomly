// Which files to show for a product. Optimised copies (product.media) win over the original URLs.
export const modelSrc = (p) => p?.media?.model || p?.modelUrl || '';
export const photoSrc = (p) => p?.media?.photo || p?.image || '';
export const thumbSrc = (p) => p?.media?.thumb || p?.media?.photo || p?.image || '';

// <img> props with a srcset when both sizes exist: <img {...imgProps(p, '(max-width: 560px) 50vw, 300px')} />
export function imgProps(p, sizes = '(max-width: 560px) 50vw, 320px') {
  if (p?.media?.photo && p?.media?.thumb) {
    return { src: p.media.thumb, srcSet: `${p.media.thumb} 600w, ${p.media.photo} 1200w`, sizes };
  }
  return { src: photoSrc(p) };
}
