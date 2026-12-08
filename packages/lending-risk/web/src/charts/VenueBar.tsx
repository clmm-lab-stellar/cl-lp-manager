// SPDX-License-Identifier: Apache-2.0
// Where the cost to move a reserve's price comes from: one stacked bar, segments in fixed categorical
// order (viz-1 SDEX order book, viz-2 classic AMM pools, viz-3 Aquarius constant-product pools), 2px
// surface gaps, 4px rounded data-end, direct labels under the bar (slot 3 is below 3:1 in light mode,
// so labels are required, DESIGN.md 7). Unmodelled pools are never drawn: they carry no cost.
import type { ReserveAssessment } from '../lib/data';
import { usd, usdCompact } from '../lib/data';

type Venue = NonNullable<ReserveAssessment['depth']>['venues'][number];

export const VENUE_SERIES = [
  { key: 'sdex', label: 'SDEX order book', color: 'var(--sik-viz-1)' },
  { key: 'classic-amm', label: 'Classic AMM pools', color: 'var(--sik-viz-2)' },
  { key: 'aquarius', label: 'Aquarius constant-product', color: 'var(--sik-viz-3)' },
] as const;

export function venueShares(venues: Venue[]) {
  return VENUE_SERIES.map((s) => ({
    ...s,
    value: venues.filter((v) => v.venue === s.key && v.modelled).reduce((a, v) => a + (v.costToMoveUp ?? 0), 0),
    pools: venues.filter((v) => v.venue === s.key && v.modelled).length,
  }));
}

export function VenueBar({ venues }: { venues: Venue[] }) {
  const shares = venueShares(venues);
  const total = shares.reduce((a, s) => a + s.value, 0);
  if (total <= 0) return <p className="text-sm text-ink-3">No modelled venue has depth for this pair.</p>;
  const visible = shares.filter((s) => s.value > 0);
  return (
    <div>
      <div className="flex h-6 w-full gap-[2px]" role="img" aria-label={visible.map((s) => `${s.label} ${usd(s.value)}`).join(', ')}>
        {visible.map((s, i) => (
          <span
            key={s.key}
            title={`${s.label}: ${usd(s.value)}`}
            className={i === visible.length - 1 ? 'rounded-r-bar' : ''}
            style={{ flexGrow: s.value, flexBasis: 0, minWidth: 3, background: s.color }}
          />
        ))}
      </div>
      <ul role="list" className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {shares.map((s) => (
          <li key={s.key} className="flex items-start gap-2 text-xs">
            <span aria-hidden className="mt-0.5 size-2.5 shrink-0 rounded-xs" style={{ background: s.color }} />
            <span className="min-w-0">
              <span className="block text-ink-2">{s.label}</span>
              <span className="block text-sm font-medium text-ink tabular" title={usd(s.value)}>
                {s.pools === 0 ? 'none' : usdCompact(s.value)}
                {s.pools > 0 && (
                  <span className="ml-1.5 text-xs font-normal text-ink-3">
                    {s.value / total < 0.01 ? "<1" : Math.round((s.value / total) * 100)}%, {s.pools} {s.pools === 1 ? 'venue' : 'venues'}
                  </span>
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
