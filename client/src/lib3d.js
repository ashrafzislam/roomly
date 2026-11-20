// Helpers for 3D: model-viewer is downloaded only when first needed.
let loader;
export function loadModelViewer() {
  loader ??= import('@google/model-viewer');
  return loader;
}

// true on a desktop with a mouse; false on phones and tablets
export const canHover =
  typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
