// SPDX-License-Identifier: Apache-2.0
// Risk map: one dot per collateral reserve, x = cost to push its price +50% (lower bound), y = USD
// borrowable out of the pool's other reserves. Both axes log10. The diagonal is ratio 1x: above it, the
// prize is larger than the cost of the move. Two series (DESIGN.md 7): viz-1 = recorded mainnet capture,
// viz-2 = the 2026-02-22 reconstruction. Fill encodes pool lending state (filled = new borrows open,
// hollow = paused, exposure latent), so state never rests on colour alone.
import { useId, useMemo, useState } from 'react';
import { usd, usdCompact, ratio as fmtRatio } from '../lib/data';

export interface RiskPoint {
  key: string;
  label: string;
  sublabel: string;
  cost: number;
  borrowable: number;
  series: 'today' | 'backtest';
  lending: boolean;
  flagged: boolean;
  href?: string;
}

const W = 720;
const H = 400;
const M = { top: 16, right: 24, bottom: 44, left: 64 };

function decades(min: number, max: number): number[] {
  const out: number[] = [];
  for (let e = Math.floor(Math.log10(min)); e <= Math.ceil(Math.log10(max)); e++) out.push(10 ** e);
  return out;
}

export function RiskMap({ points, cheapThreshold, labelKeys }: { points: RiskPoint[]; cheapThreshold: number; labelKeys: string[] }) {
  const id = useId();
  const [active, setActive] = useState<string | null>(null);
  const { xs, ys, x, y } = useMemo(() => {
    const costs = points.map((p) => p.cost).concat(cheapThreshold);
    const bors = points.map((p) => p.borrowable);
    const x0 = 10 ** Math.floor(Math.log10(Math.min(...costs)));
    const x1 = 10 ** Math.ceil(Math.log10(Math.max(...costs)));
    const y0 = 10 ** Math.floor(Math.log10(Math.min(...bors)));
    const y1 = 10 ** Math.ceil(Math.log10(Math.max(...bors)));
    const lx = (v: number) => M.left + ((Math.log10(v) - Math.log10(x0)) / (Math.log10(x1) - Math.log10(x0))) * (W - M.left - M.right);
    const ly = (v: number) => H - M.bottom - ((Math.log10(v) - Math.log10(y0)) / (Math.log10(y1) - Math.log10(y0))) * (H - M.top - M.bottom);
    return { xs: decades(x0, x1), ys: decades(y0, y1), x: lx, y: ly };
  }, [points, cheapThreshold]);

  const xMin = xs[0]!;
  const xMax = xs[xs.length - 1]!;
  const yMin = ys[0]!;
  const yMax = ys[ys.length - 1]!;
  // Ratio-1 diagonal clipped to the plot box.
  const d0 = Math.max(xMin, yMin);
  const d1 = Math.min(xMax, yMax);
  const act = points.find((p) => p.key === active) ?? null;
  // Dots closer than this many viewBox units cover each other; the tooltip then lists every one of them,
  // so a covered reserve is still reachable (the position is never nudged, it would misstate the data).
  const OVERLAP = 8;
  const peersOf = (p: RiskPoint) =>
    points.filter((q) => Math.hypot(x(q.cost) - x(p.cost), y(q.borrowable) - y(p.borrowable)) < OVERLAP);
  const actPeers = act ? peersOf(act) : [];

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-labelledby={`${id}-d`}>
        <desc id={`${id}-d`}>
          Scatter of {points.length} reserves, cost to move price +50 percent against value borrowable, both on log scales.
        </desc>
        {xs.map((v) => (
          <g key={`x${v}`}>
            <line x1={x(v)} x2={x(v)} y1={M.top} y2={H - M.bottom} stroke="var(--sik-viz-grid)" strokeWidth={1} />
            <text x={x(v)} y={H - M.bottom + 18} textAnchor="middle" fontSize={12} fill="var(--sik-viz-label)" className="tabular">
              {usdCompact(v)}
            </text>
          </g>
        ))}
        {ys.map((v) => (
          <g key={`y${v}`}>
            <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke="var(--sik-viz-grid)" strokeWidth={1} />
            <text x={M.left - 8} y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--sik-viz-label)" className="tabular">
              {usdCompact(v)}
            </text>
          </g>
        ))}
        <line x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} stroke="var(--sik-viz-axis)" strokeWidth={1} />
        <text x={(M.left + W - M.right) / 2} y={H - 6} textAnchor="middle" fontSize={12} fill="var(--sik-viz-label)">
          Cost to push price +50% (USD, estimate, modelled venues)
        </text>
        <text transform={`translate(14 ${(M.top + H - M.bottom) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fill="var(--sik-viz-label)">
          Borrowable against it (USD)
        </text>

        {d1 > d0 && (
          <g>
            <line x1={x(d0)} y1={y(d0)} x2={x(d1)} y2={y(d1)} stroke="var(--sik-viz-axis)" strokeWidth={1} strokeDasharray="4 4" />
            <text x={x(d1) - 6} y={y(d1) + 16} textAnchor="end" fontSize={12} fill="var(--sik-viz-label)">
              ratio 1x
            </text>
          </g>
        )}
        <g>
          <line x1={x(cheapThreshold)} x2={x(cheapThreshold)} y1={M.top} y2={H - M.bottom} stroke="var(--sik-viz-axis)" strokeWidth={1} strokeDasharray="2 3" />
          <text x={x(cheapThreshold) + 6} y={M.top + 12} fontSize={12} fill="var(--sik-viz-label)">
            cheap below {usdCompact(cheapThreshold)}
          </text>
        </g>

        {points.map((p) => {
          const color = p.series === 'today' ? 'var(--sik-viz-1)' : 'var(--sik-viz-2)';
          const cx = x(p.cost);
          const cy = y(p.borrowable);
          const on = active === p.key;
          const labelled = labelKeys.includes(p.key);
          const peers = peersOf(p);
          const stackTop = peers.length > 1 && peers[peers.length - 1]!.key === p.key;
          return (
            <g
              key={p.key}
              tabIndex={0}
              role="button"
              aria-label={`${p.label}, ${p.sublabel}: cost ${usd(p.cost)}, borrowable ${usd(p.borrowable)}, ratio ${fmtRatio(p.borrowable / p.cost)}${p.flagged ? ', flagged manipulable' : ''}${p.lending ? '' : ', pool not lending'}`}
              onPointerEnter={() => setActive(p.key)}
              onPointerLeave={() => setActive((a) => (a === p.key ? null : a))}
              onFocus={() => setActive(p.key)}
              onBlur={() => setActive((a) => (a === p.key ? null : a))}
              onClick={() => p.href && (window.location.hash = p.href.slice(1))}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && p.href) {
                  e.preventDefault();
                  window.location.hash = p.href.slice(1);
                }
              }}
              className="cursor-pointer outline-none"
            >
              <circle cx={cx} cy={cy} r={10} fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={on ? 7 : 5.5}
                fill={p.lending ? color : 'var(--sik-surface)'}
                stroke={p.lending ? 'var(--sik-surface)' : color}
                strokeWidth={2}
              />
              {stackTop && (
                <text x={cx - 9} y={cy - 8} textAnchor="end" fontSize={11} fontWeight={600} fill="var(--sik-ink-2)">
                  {peers.length} overlap
                </text>
              )}
              {on && <circle cx={cx} cy={cy} r={10} fill="none" stroke="var(--sik-accent)" strokeWidth={2} />}
              {labelled && (
                <text x={cx + 10} y={cy - 8} fontSize={12} fill="var(--sik-ink-2)">
                  {p.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {act && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-[var(--sik-z-popover)] min-w-[14rem] rounded-sm border border-line bg-raised px-3 py-2 text-xs shadow-2"
          style={{
            left: `${(x(act.cost) / W) * 100}%`,
            top: `${(y(act.borrowable) / H) * 100}%`,
            transform: x(act.cost) > W * 0.6 ? 'translate(calc(-100% - 12px), -50%)' : 'translate(12px, -50%)',
          }}
        >
          <p className="font-semibold text-ink">{act.label}</p>
          <p className="text-ink-3">{act.sublabel}</p>
          <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 tabular">
            <dt className="text-ink-3">Cost +50%</dt>
            <dd className="text-right text-ink">{usd(act.cost)}</dd>
            <dt className="text-ink-3">Borrowable</dt>
            <dd className="text-right text-ink">{usd(act.borrowable)}</dd>
            <dt className="text-ink-3">Ratio</dt>
            <dd className="text-right text-ink">{fmtRatio(act.borrowable / act.cost)}</dd>
          </dl>
          <p className="mt-1.5 text-ink-3">
            {act.flagged ? 'Flagged manipulable. ' : 'Not flagged. '}
            {act.lending ? 'Pool accepts new borrows.' : 'Pool not lending: exposure latent.'}
          </p>
          {actPeers.length > 1 && (
            <div className="mt-1.5 border-t border-line pt-1.5">
              <p className="text-ink-3">{actPeers.length} reserves sit at this spot:</p>
              <ul role="list" className="tabular">
                {actPeers.map((q) => (
                  <li key={q.key} className={q.key === act.key ? 'font-semibold text-ink' : 'text-ink-2'}>
                    {q.label}: {usdCompact(q.borrowable)}, {q.lending ? 'lending' : 'not lending'}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function RiskLegend() {
  return (
    <ul role="list" className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-ink-2">
      <li className="flex items-center gap-1.5">
        <svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="5" fill="var(--sik-viz-1)" /></svg>
        Mainnet today (recorded capture)
      </li>
      <li className="flex items-center gap-1.5">
        <svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="5" fill="var(--sik-viz-2)" /></svg>
        YieldBlox 2026-02-22 (reconstruction)
      </li>
      <li className="flex items-center gap-1.5">
        <svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="4" fill="var(--sik-surface)" stroke="var(--sik-ink-3)" strokeWidth="2" /></svg>
        Hollow: pool not lending (on ice or frozen)
      </li>
    </ul>
  );
}
