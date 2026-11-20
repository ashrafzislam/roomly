// Helpers for 3D: model-viewer is downloaded only when first needed.
let loader;
export function loadModelViewer() {
  // Our .glb files use meshopt compression; model-viewer needs a decoder script (self-hosted in public/vendor)
  self.ModelViewerElement = { ...(self.ModelViewerElement || {}), meshoptDecoderLocation: '/vendor/meshopt_decoder.js' };
  loader ??= import('@google/model-viewer');
  return loader;
}

// true on a desktop with a mouse; false on phones and tablets
export const canHover =
  typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
