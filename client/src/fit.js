// "Will it fit?": compare a product's size with the customer's free space. All numbers in cm.
// The product may be turned 90° on the floor, so the best of the two orientations is used.
const KEY = 'roomly-space';
export const TIGHT_CM = 10; // less than this much spare = "Tight fit"
export const CM_PER_FT = 30.48;

export function loadSpace() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    return s && s.w > 0 && s.d > 0 ? s : null;
  } catch {
    return null;
  }
}
export function saveSpace(space) {
  if (space) localStorage.setItem(KEY, JSON.stringify(space));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event('roomly-space')); // other components on the page update too
}

export const hasSize = (p) => p?.size?.w > 0 && p?.size?.d > 0 && p?.size?.h > 0;

// -> { status: 'fits' | 'tight' | 'too-big', rotated, spareW, spareD, spareH }
export function checkFit(size, space) {
  const options = [
    { rotated: false, pw: size.w, pd: size.d },
    { rotated: true, pw: size.d, pd: size.w },
  ].map((o) => ({ ...o, spareW: space.w - o.pw, spareD: space.d - o.pd }));
  // prefer an orientation that fits, then the one with the most room on its tightest side
  const best = options.sort((a, b) => Math.min(b.spareW, b.spareD) - Math.min(a.spareW, a.spareD))[0];
  const spareH = space.h > 0 ? space.h - size.h : null;
  const spares = [best.spareW, best.spareD, ...(spareH === null ? [] : [spareH])];
  const least = Math.min(...spares);
  const status = least < 0 ? 'too-big' : least < TIGHT_CM ? 'tight' : 'fits';
  return { ...best, spareH, status };
}

export const FIT_LABEL = { fits: 'Fits', tight: 'Tight fit', 'too-big': 'Too big' };

// 12.3 -> "12 cm"; in feet mode -> 1′ 3″ style is hard to read, so use decimal feet
export const fmtLen = (cm, unit) => (unit === 'ft' ? `${(cm / CM_PER_FT).toFixed(1)} ft` : `${Math.round(cm)} cm`);
