// Small input-validation helpers shared by the routes.
import mongoose from 'mongoose';

export const isId = (v) => typeof v === 'string' && mongoose.Types.ObjectId.isValid(v) && /^[a-f\d]{24}$/i.test(v);

// Error with an HTTP status; the error handler in app.js sends err.status + err.message
export const httpError = (status, message) => Object.assign(new Error(message), { status });

// Trimmed string with a maximum length (throws 400 when too long or not a string)
export function str(value, { max, label, required = false } = {}) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') throw httpError(400, `${label} must be text`);
  const v = value.trim();
  if (required && !v) throw httpError(400, `${label} is required`);
  if (max && v.length > max) throw httpError(400, `${label} must be ${max} characters or fewer`);
  return v;
}

// Whole number in [min, max], or the fallback when missing/invalid
export function int(value, { min, max, fallback }) {
  const n = parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
}
