// Product size in centimetres: { w, d, h } (width × depth × height).
import { httpError } from './validate.js';

const UNIT = { mm: 0.1, cm: 1, m: 100, in: 2.54, inch: 2.54, '"': 2.54 };

// "85 × 77 × 107 cm (W × D × H)", "85x77x107cm", "0.85 x 0.77 x 1.07 m" -> { w: 85, d: 77, h: 107 }
export function parseDimensions(text) {
  const m = String(text || '').match(/(\d+(?:\.\d+)?)\s*[×xX*]\s*(\d+(?:\.\d+)?)\s*[×xX*]\s*(\d+(?:\.\d+)?)\s*(mm|cm|m|inch|in|")?/);
  if (!m) return null;
  const f = UNIT[m[4] || 'cm'];
  const [w, d, h] = [m[1], m[2], m[3]].map((n) => Math.round(Number(n) * f * 10) / 10);
  return w > 0 && d > 0 && h > 0 ? { w, d, h } : null;
}

export const formatDimensions = ({ w, d, h }) => `${w} × ${d} × ${h} cm (W × D × H)`;

// From the seller form: three numbers 0.1–2000 cm, or all empty (= no size)
export function cleanSize(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'object') throw httpError(400, 'Size must be width, depth and height in cm');
  const parts = ['w', 'd', 'h'].map((k) => (value[k] === '' || value[k] === null || value[k] === undefined ? null : Number(value[k])));
  if (parts.every((n) => n === null)) return null;
  if (parts.some((n) => n === null || !Number.isFinite(n) || n < 0.1 || n > 2000)) {
    throw httpError(400, 'Enter width, depth and height between 0.1 and 2000 cm');
  }
  const [w, d, h] = parts.map((n) => Math.round(n * 10) / 10);
  return { w, d, h };
}
