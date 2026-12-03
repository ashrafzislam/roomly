// Small single-series bar chart (no library). Bars are SVG; text is HTML so it never stretches.
// Hover / focus / tap a day to see its value. A hidden table gives screen readers the same numbers.
import { useEffect, useRef, useState } from 'react';

const niceMax = (v) => {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v);
};

export default function BarChart({ data, format = String, label, height = 180, empty = 'No data yet' }) {
  const [active, setActive] = useState(null);
  const areaRef = useRef(null);
  const [W, setW] = useState(600); // measured plot width in px, so bars and corners are drawn in real pixels
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(100, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = height;
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const allZero = data.every((d) => !d.value);
  const n = data.length;
  const slot = W / n;
  const gap = Math.min(4, slot * 0.25); // surface gap between bars (≥2px)
  const ticks = [0, 0.5, 1];
  const a = active !== null ? data[active] : null;

  return (
    <figure className="bar-chart" aria-label={label}>
      <div className="bc-plot" style={{ height }} onMouseLeave={() => setActive(null)}>
        <div className="bc-yaxis" aria-hidden="true">
          {ticks.slice().reverse().map((t) => <span key={t}>{allZero ? '' : format(max * t)}</span>)}
        </div>
        <div className="bc-area" ref={areaRef}>
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
            {ticks.map((t) => <line key={t} x1="0" x2={W} y1={H - t * (H - 1) - 0.5} y2={H - t * (H - 1) - 0.5} className="bc-grid" />)}
            {data.map((d, i) => {
              const h = (d.value / max) * (H - 2);
              const x = i * slot + gap / 2;
              const w = slot - gap;
              if (h <= 0) return null;
              // rounded top only (anchored to the baseline)
              const r = Math.min(4, w / 2, h);
              const top = H - h;
              return (
                <path
                  key={d.key}
                  className={`bc-bar ${active === i ? 'on' : ''}`}
                  d={`M${x},${H} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${H} Z`}
                />
              );
            })}
          </svg>
          {/* hit targets: the whole column of each day, bigger than the bar */}
          <div className="bc-hits">
            {data.map((d, i) => (
              <button
                key={d.key}
                type="button"
                className="bc-hit"
                aria-label={`${d.label}: ${format(d.value)}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(i)}
              />
            ))}
          </div>
          {a && (
            <div className="bc-tip" role="status" style={{ left: `${((active + 0.5) / n) * 100}%`, transform: `translate(${active > n * 0.75 ? '-100%' : active < n * 0.25 ? '0' : '-50%'}, -100%)` }}>
              <small>{a.label}</small>
              <b>{format(a.value)}</b>
              {a.note && <small>{a.note}</small>}
            </div>
          )}
          {allZero && <p className="bc-empty">{empty}</p>}
        </div>
      </div>
      <div className="bc-xaxis" aria-hidden="true">
        <span>{data[0]?.label}</span>
        <span>{data[Math.floor(n / 2)]?.label}</span>
        <span>{data[n - 1]?.label}</span>
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>{data.map((d) => <tr key={d.key}><th scope="row">{d.label}</th><td>{format(d.value)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
