// Poly Haven's 1k glTF downloads use JPG textures, which have no transparency. Glass materials that rely on the
// texture's alpha (alphaMode BLEND, alpha factor 1) then render as solid, dark panels (e.g. clock faces look black).
// This turns such glass into clear glass: no base texture, a light tint, low opacity, smooth and non-metallic.
// Materials with real transparency (an alpha factor below 1, an alpha channel in the texture, or transmission) are left alone.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const GLASS = /glass|lens/i;

export async function fixGlass(file) {
  await MeshoptDecoder.ready;
  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  const doc = await io.read(file);
  const fixed = [];
  for (const m of doc.getRoot().listMaterials()) {
    if (!GLASS.test(m.getName()) || m.getAlphaMode() !== 'BLEND' || m.getAlpha() < 0.99) continue;
    if (m.getExtension('KHR_materials_transmission')) continue;
    const tex = m.getBaseColorTexture();
    if (tex) {
      const meta = await sharp(Buffer.from(tex.getImage())).metadata().catch(() => ({}));
      if (meta.hasAlpha) {
        const { data } = await sharp(Buffer.from(tex.getImage())).extractChannel('alpha').stats().then((s) => ({ data: s })).catch(() => ({}));
        if (data && data.channels?.[0]?.min < 250) continue; // the texture really is see-through
      }
    }
    m.setBaseColorTexture(null);
    m.setBaseColorFactor([0.92, 0.95, 1, 0.14]);
    m.setMetallicFactor(0);
    m.setRoughnessFactor(0.05);
    m.setMetallicRoughnessTexture(null);
    fixed.push(m.getName());
  }
  if (fixed.length) await io.write(file, doc);
  return fixed;
}
