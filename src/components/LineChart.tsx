"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

export type ChartPoint = { x: number; y: number; tip: string; sub?: string };
type Tick = { v: number; label: string };

/**
 * Courbe à une série : trait 2 px, lavis à 10 %, réticule et info-bulle au survol ou au clavier.
 * Le tracé est en coordonnées 0–1000 étirées ; les textes et le point sont en HTML pour ne pas être déformés.
 */
export function LineChart({ points, xDomain, yMax, xTicks, yTicks, step, height = 260, reference, label, reveal }: {
  points: ChartPoint[]; xDomain: [number, number]; yMax: number; xTicks: Tick[]; yTicks: Tick[];
  step?: boolean; height?: number; reference?: { y: number; label: string }; label: string; reveal?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const W = 1000, H = height;
  const sx = (x: number) => ((x - xDomain[0]) / (xDomain[1] - xDomain[0] || 1)) * W;
  const sy = (y: number) => H - (y / (yMax || 1)) * H;

  let d = "";
  points.forEach((p, i) => {
    if (i === 0) d = step ? `M0 ${H} H${sx(p.x)} V${sy(p.y)}` : `M${sx(p.x)} ${sy(p.y)}`;
    else d += step ? ` H${sx(p.x)} V${sy(p.y)}` : ` L${sx(p.x)} ${sy(p.y)}`;
  });
  if (step && points.length) d += ` H${W}`;
  const area = points.length ? `${d} V${H} H${step ? 0 : sx(points[0].x)} Z` : "";

  function nearest(clientX: number) {
    const r = box.current!.getBoundingClientRect();
    const x = xDomain[0] + ((clientX - r.left) / r.width) * (xDomain[1] - xDomain[0]);
    let best = 0;
    points.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(points[best].x - x)) best = i; });
    return best;
  }
  const onMove = (e: PointerEvent) => points.length && setActive(nearest(e.clientX));
  const onKey = (e: KeyboardEvent) => {
    if (!points.length) return;
    if (e.key === "ArrowRight") setActive((a) => Math.min(points.length - 1, (a ?? -1) + 1));
    else if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? points.length) - 1));
    else return;
    e.preventDefault();
  };
  const p = active !== null ? points[active] : null;
  const left = (x: number) => `${(sx(x) / W) * 100}%`;

  return (
    <figure className="chart" aria-label={label}>
      <div className="chart-plot" style={{ height: H }} ref={box} tabIndex={0} role="img" aria-label={label}
        onPointerMove={onMove} onPointerLeave={() => setActive(null)} onKeyDown={onKey} onBlur={() => setActive(null)}>
        {yTicks.map((t) => <div key={t.v} className="chart-grid" style={{ top: sy(t.v) }}><span>{t.label}</span></div>)}
        {reference && <div className="chart-ref" style={{ top: sy(reference.y) }}><span>{reference.label}</span></div>}
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={reveal ? "chart-svg reveal" : "chart-svg"} aria-hidden>
          <path d={area} className="chart-area" />
          <path d={d} className="chart-line" vectorEffect="non-scaling-stroke" />
        </svg>
        {p && <>
          <div className="chart-cross" style={{ left: left(p.x) }} />
          <div className="chart-dot" style={{ left: left(p.x), top: sy(p.y) }} />
          <div className={`chart-tip${sx(p.x) > W * 0.6 ? " flip" : ""}`} style={{ left: left(p.x), top: Math.max(0, sy(p.y) - 12) }} role="status">
            <strong>{p.tip}</strong>{p.sub && <span>{p.sub}</span>}
          </div>
        </>}
      </div>
      <div className="chart-x">{xTicks.map((t) => <span key={t.v} style={{ left: left(t.v) }}>{t.label}</span>)}</div>
    </figure>
  );
}
