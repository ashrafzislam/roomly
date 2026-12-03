// "Will it fit?" panel on the product page: the customer enters their free space (cm or feet), and sees
// Fits / Tight fit / Too big with a small top-down plan drawn to scale. The space is remembered (localStorage).
import { useEffect, useId, useState } from 'react';
import { CM_PER_FT, FIT_LABEL, checkFit, fmtLen, loadSpace, saveSpace, TIGHT_CM } from '../fit.js';
import { RulerIcon } from './Icons.jsx';

const toInput = (cm, unit) => (cm ? String(unit === 'ft' ? Math.round((cm / CM_PER_FT) * 100) / 100 : Math.round(cm)) : '');

function Plan({ size, space, fit, unit }) {
  // fit the larger of the two rectangles into a 260×180 drawing, keeping proportions
  const pw = fit.rotated ? size.d : size.w;
  const pd = fit.rotated ? size.w : size.d;
  const W = Math.max(space.w, pw);
  const D = Math.max(space.d, pd);
  const scale = Math.min(260 / W, 170 / D);
  const sw = space.w * scale, sd = space.d * scale;
  const ow = pw * scale, od = pd * scale;
  const vbW = W * scale + 40, vbH = D * scale + 46;
  const sx = 20 + (W * scale - sw) / 2, sy = 22 + (D * scale - sd) / 2;
  const ox = 20 + (W * scale - ow) / 2, oy = 22 + (D * scale - od) / 2;
  return (
    <svg className={`fit-plan ${fit.status}`} viewBox={`0 0 ${vbW} ${vbH}`} role="img"
      aria-label={`Top-down plan: your space ${fmtLen(space.w, unit)} by ${fmtLen(space.d, unit)}, product ${fmtLen(pw, unit)} by ${fmtLen(pd, unit)}${fit.rotated ? ', turned sideways' : ''}`}>
      <rect x={sx} y={sy} width={sw} height={sd} className="fit-space" rx="4" />
      <rect x={ox} y={oy} width={ow} height={od} className="fit-item" rx="3" />
      <text x={sx + sw / 2} y={sy - 7} textAnchor="middle" className="fit-dim">{fmtLen(space.w, unit)}</text>
      <text x={sx - 7} y={sy + sd / 2} textAnchor="middle" className="fit-dim" transform={`rotate(-90 ${sx - 7} ${sy + sd / 2})`}>{fmtLen(space.d, unit)}</text>
      {ow > 46 && od > 18 && (
        <text x={ox + ow / 2} y={oy + od / 2 + 4} textAnchor="middle" className="fit-item-label">{fmtLen(pw, unit)} × {fmtLen(pd, unit)}</text>
      )}
    </svg>
  );
}

export default function WillItFit({ product }) {
  const uid = useId();
  const saved = loadSpace();
  const [unit, setUnit] = useState(saved?.unit || 'cm');
  const [w, setW] = useState(toInput(saved?.w, saved?.unit || 'cm'));
  const [d, setD] = useState(toInput(saved?.d, saved?.unit || 'cm'));
  const [h, setH] = useState(toInput(saved?.h, saved?.unit || 'cm'));

  const f = unit === 'ft' ? CM_PER_FT : 1;
  const num = (v) => (v === '' ? 0 : Number(v));
  const valid = (v) => v === '' || (Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) * f <= 5000);
  const inputsOk = valid(w) && valid(d) && valid(h);
  const space = inputsOk && num(w) > 0 && num(d) > 0 ? { w: num(w) * f, d: num(d) * f, h: num(h) * f || 0, unit } : null;

  // remember the space for other products (and Compare)
  useEffect(() => { if (space) saveSpace(space); }, [space?.w, space?.d, space?.h, unit]); // eslint-disable-line react-hooks/exhaustive-deps

  function switchUnit(next) {
    if (next === unit) return;
    const conv = (v) => (v === '' || !Number.isFinite(Number(v)) ? v : toInput(Number(v) * f, next));
    setW(conv(w)); setD(conv(d)); setH(conv(h)); setUnit(next);
  }
  function clear() { setW(''); setD(''); setH(''); saveSpace(null); }

  const size = product.size;
  if (!(size?.w > 0 && size?.d > 0 && size?.h > 0)) return null;
  const fit = space && checkFit(size, space);

  const message = fit && {
    fits: `Fits with ${fmtLen(Math.min(fit.spareW, fit.spareD, fit.spareH ?? Infinity), unit)} to spare${fit.rotated ? ' when turned sideways' : ''}.`,
    tight: `It fits, but with less than ${fmtLen(TIGHT_CM, unit)} to spare${fit.rotated ? ' (turned sideways)' : ''}. Measure again to be sure.`,
    'too-big': [
      fit.spareW < 0 && `${fmtLen(-fit.spareW, unit)} too wide`,
      fit.spareD < 0 && `${fmtLen(-fit.spareD, unit)} too deep`,
      fit.spareH !== null && fit.spareH < 0 && `${fmtLen(-fit.spareH, unit)} too tall`,
    ].filter(Boolean).join(', ') + '.',
  }[fit.status];

  return (
    <section className="fit card" aria-labelledby={`${uid}-t`}>
      <div className="fit-head">
        <h3 id={`${uid}-t`}><RulerIcon width={20} height={20} /> Will it fit?</h3>
        <div className="seg" role="group" aria-label="Units">
          {['cm', 'ft'].map((u) => (
            <button key={u} type="button" aria-pressed={unit === u} className={unit === u ? 'on' : ''} onClick={() => switchUnit(u)}>{u === 'ft' ? 'feet' : 'cm'}</button>
          ))}
        </div>
      </div>
      <p className="small-print">This product: {fmtLen(size.w, unit)} wide × {fmtLen(size.d, unit)} deep × {fmtLen(size.h, unit)} tall. Enter your free space:</p>
      <div className="fit-inputs">
        {[['Width', w, setW, true], ['Depth', d, setD, true], ['Height', h, setH, false]].map(([label, v, setV, req]) => (
          <label key={label} className={valid(v) ? '' : 'invalid'}>
            <span>{label}{!req && <small className="muted"> (optional)</small>}</span>
            <span className="unit-input">
              <input type="number" inputMode="decimal" min="0" step="any" value={v} onChange={(e) => setV(e.target.value)} aria-invalid={!valid(v)} />
              <i aria-hidden="true">{unit}</i>
            </span>
          </label>
        ))}
      </div>
      {!inputsOk && <p className="field-error" role="alert">Use positive numbers only.</p>}
      <div aria-live="polite">
        {fit && (
          <div className={`fit-result ${fit.status}`}>
            <Plan size={size} space={space} fit={fit} unit={unit} />
            <div>
              <b className="fit-badge">{FIT_LABEL[fit.status]}</b>
              <p>{message}</p>
              <button type="button" className="link-btn small-print" onClick={clear}>Clear my space</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
