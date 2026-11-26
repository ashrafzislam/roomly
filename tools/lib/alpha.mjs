// Lowest alpha value of an image (255 = fully opaque). Note: sharp's stats() always reads the input image,
// so extractChannel('alpha').stats() would return the red channel; the alpha is the last channel instead.
import sharp from 'sharp';

export async function alphaMin(buf) {
  const img = sharp(buf);
  const { hasAlpha } = await img.metadata();
  if (!hasAlpha) return 255;
  const { channels } = await img.stats();
  return channels[channels.length - 1].min;
}
