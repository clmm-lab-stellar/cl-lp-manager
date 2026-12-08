// SPDX-License-Identifier: Apache-2.0
import { ArrowLeft, Pause, Play } from '@phosphor-icons/react';
import {
  ChartFrame,
  DataTable,
  EmptyState,
  GateNotice,
  Hash,
  PageHeader,
  ProvenanceChip,
  StatusTable,
  UnknownValue,
  type Column,
  type StatusRow,
} from '../ui/kit';
import { VenueBar } from '../charts/VenueBar';
import {
  CAPTURE,
  COST_ESTIMATE,
  FLAG_TEXT,
  flagAssumed,
  foundVia,
  poolLabel,
  price,
  ratio,
  report,
  reserveLabel,
  STATUS_TEXT,
  usd,
  type Flag,
  type PoolAssessment,
  type ReserveAssessment,
} from '../lib/data';
import { href } from '../lib/route';

const ALL_FLAGS: Flag[] = [
  'NO_CROSS_SOURCE_MEDIAN',
  'SINGLE_SOURCE',
  'DEVIATION_UNBOUNDED',
  'STALE_WINDOW_WIDE',
  'ORACLE_NOT_LEGIBLE',
  'THIN_ASK_DEPTH',
  'CHEAP_TO_MOVE',
  'UNPRICEABLE',
];

function money(n: number | null, reason: string) {
  return n === null ? <UnknownValue reason={reason} /> : usd(n);
}

function reserveColumns(pool: PoolAssessment): Column<ReserveAssessment>[] {
  return [
    {
      key: 'asset',
      header: 'Reserve',
      cell: (r) => (
        <a href={href.pool(pool.pool, r.asset)} className="font-medium text-accent hover:underline">
          {reserveLabel(r)}
        </a>
      ),
      sortValue: (r) => reserveLabel(r),
    },
    { key: 'cf', header: 'C-factor', cell: (r) => r.cFactor.toFixed(2), numeric: true, sortValue: (r) => r.cFactor },
    { key: 'sup', header: 'Supplied', cell: (r) => money(r.suppliedUsd, 'The oracle returned no price for this asset.'), numeric: true, sortValue: (r) => r.suppliedUsd ?? -1, hideOnMobile: true },
    { key: 'price', header: 'Price', cell: (r) => (r.priceUsd === null ? <UnknownValue reason="The pool's oracle returned no price for this asset." /> : `$${price(r.priceUsd)}`), numeric: true, hideOnMobile: true },
    {
      key: 'cost',
      header: 'Cost +50%',
      cell: (r) =>
        r.depth?.referencePrice === 1 && r.depth.source === 'none' ? (
          <span className="text-ink-3">base asset</span>
        ) : (
          money(r.costToManipulateUsd, 'No priced market for this pair, or no oracle price.')
        ),
      numeric: true,
      sortValue: (r) => r.costToManipulateUsd ?? -1,
    },
    { key: 'sdex', header: 'SDEX share', cell: (r) => (r.depth?.sdexCostToMoveUp == null ? <span className="text-ink-3">none</span> : usd(r.depth.sdexCostToMoveUp)), numeric: true, hideOnMobile: true },
    {
      key: 'bor',
      header: 'Borrowable',
      cell: (r) => (r.usableAsCollateral ? money(r.borrowableAgainstUsd, 'Not computed.') : <span className="text-ink-3">not collateral</span>),
      numeric: true,
      sortValue: (r) => r.borrowableAgainstUsd ?? -1,
    },
    { key: 'ratio', header: 'Ratio', cell: (r) => (r.manipulabilityRatio === null ? <span className="text-ink-3">none</span> : ratio(r.manipulabilityRatio)), numeric: true, sortValue: (r) => r.manipulabilityRatio ?? -1 },
    { key: 'm', header: 'Flagged', cell: (r) => (r.manipulable ? <span className="font-semibold text-critical-ink">Yes</span> : 'No'), sortValue: (r) => (r.manipulable ? 1 : 0) },
  ];
}

function OraclePanel({ pool }: { pool: PoolAssessment }) {
  const o = pool.oracleResolution;
  const rows: [string, React.ReactNode][] = [
    ['Contract', <Hash value={o.oracle} />],
    ['Kind (from its exported functions)', o.kind === 'blend-oracle-aggregator' ? 'Blend oracle aggregator' : o.kind === 'sep40-other' ? 'SEP-40 build this tool does not read yet' : o.kind],
    ['Base asset', o.baseAsset ? <Hash value={o.baseAsset} /> : <UnknownValue reason="Synthetic USD unit (Other(USD)) or unreadable; depth is measured against canonical USDC." label="Synthetic USD" />],
    ['Decimals', o.decimals ?? <UnknownValue reason="Not readable from this oracle build." />],
    ['Staleness ceiling (max_age)', o.maxAgeSeconds === null ? <UnknownValue reason="This oracle build exposes no max_age." /> : `${o.maxAgeSeconds} s`],
    ['Feed resolution', o.resolutionSeconds === null ? <UnknownValue reason="Not exposed by this oracle build." /> : `${o.resolutionSeconds} s`],
    ['Upstream sources', o.sourceCount ?? <UnknownValue reason="Not exposed by this oracle build." />],
    [
      'Cross-source median',
      o.crossSourceMedian === null ? (
        <UnknownValue reason="This oracle build is not read by the tool yet (LRL-024). Whether it takes a median is unknown; the flag rule treats it as absent." />
      ) : o.crossSourceMedian ? (
        'Yes'
      ) : (
        'No'
      ),
    ],
  ];
  return (
    <section aria-labelledby="oracle-h" className="rounded-md border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <h2 id="oracle-h" className="text-sm font-semibold text-ink">Oracle configuration</h2>
        <ProvenanceChip {...CAPTURE} />
      </div>
      <dl className="grid grid-cols-1 gap-x-8 gap-y-3 px-4 py-4 text-sm sm:grid-cols-2 sm:px-5">
        {rows.map(([k, v]) => (
          <div key={k} className="flex min-w-0 items-baseline justify-between gap-4 border-b border-line pb-2 last:border-b-0 sm:[&:nth-last-child(2)]:border-b-0">
            <dt className="text-ink-3">{k}</dt>
            <dd className="min-w-0 text-right text-ink tabular">{v}</dd>
          </div>
        ))}
      </dl>
      {o.notes.length > 0 && (
        <ul role="list" className="border-t border-line px-4 py-3 text-xs text-ink-2 sm:px-5">
          {o.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReserveDetail({ pool, r }: { pool: PoolAssessment; r: ReserveAssessment }) {
  const d = r.depth;
  const flagRows: StatusRow[] = ALL_FLAGS.map((f) => {
    const on = r.flags.includes(f);
    const assumed = on && flagAssumed(f, pool.oracleResolution);
    return {
      id: f,
      name: FLAG_TEXT[f].label,
      status: on ? 'warn' : 'pass',
      statusLabel: assumed ? 'Assumed, not read' : on ? 'Raised' : 'Clear',
      detail: assumed ? `${FLAG_TEXT[f].why} This oracle build is not read (LRL-024), so the flag is a conservative assumption, not a finding.` : FLAG_TEXT[f].why,
    };
  });
  return (
    <section aria-labelledby="res-h" className="flex flex-col gap-4 border-t border-line pt-8">
      <div>
        <h2 id="res-h" className="text-xl font-semibold tracking-tight text-ink">
          {reserveLabel(r)} in {poolLabel(pool)}
        </h2>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-2">
          <Hash value={r.asset} />
          <span>
            {r.manipulable
              ? 'Flagged manipulable.'
              : r.usableAsCollateral
                ? 'Usable as collateral, not flagged.'
                : 'Not usable as collateral, so it cannot be the inflated side of an attack.'}
          </span>
        </p>
      </div>

      {d && d.venues.length > 0 ? (
        <ChartFrame
          title="Where the cost to move this price comes from"
          subtitle={`USD to push ${reserveLabel(r)} +${Math.round(r.movePct * 100)}% on each modelled venue; total ${r.costToManipulateUsd === null ? 'unknown' : usd(r.costToManipulateUsd)} (estimate [E], modelled venues only)`}
          provenance={<ProvenanceChip {...COST_ESTIMATE} />}
          table={
            <DataTable
              dense
              rows={d.venues}
              rowKey={(v) => `${v.venue}:${v.id}`}
              columns={[
                { key: 'venue', header: 'Venue', cell: (v) => (v.venue === 'sdex' ? 'SDEX order book' : v.venue === 'classic-amm' ? 'Classic AMM' : 'Aquarius') },
                { key: 'type', header: 'Type', cell: (v) => v.poolType.replace('_', ' ') },
                { key: 'id', header: 'Id', cell: (v) => (v.id === 'orderbook' ? 'order book' : <Hash value={v.id} />), hideOnMobile: true },
                { key: 'fee', header: 'Fee', cell: (v) => (v.feeFraction === null ? <span className="text-ink-3">n/a</span> : `${(v.feeFraction * 10_000).toFixed(0)} bps`), numeric: true, hideOnMobile: true },
                { key: 'spot', header: 'Spot', cell: (v) => (v.spotPrice === null ? <span className="text-ink-3">n/a</span> : price(v.spotPrice)), numeric: true, hideOnMobile: true },
                {
                  key: 'cost',
                  header: 'Cost +50%',
                  cell: (v) => (v.modelled ? usd(v.costToMoveUp ?? 0) : <span className="text-ink-3">not modelled</span>),
                  numeric: true,
                  sortValue: (v) => v.costToMoveUp ?? -1,
                },
                { key: 'note', header: 'Note', cell: (v) => <span className="text-ink-3">{v.note}</span>, hideOnMobile: true },
              ]}
            />
          }
        >
          <VenueBar venues={d.venues} />
          {d.venues.some((v) => !v.modelled) && (
            <p className="mt-3 text-xs text-ink-3">
              {d.venues.filter((v) => !v.modelled).length} more pool(s) for this pair exist (stable, concentrated or disabled) and are not
              counted. Switch to Table to see them.
            </p>
          )}
        </ChartFrame>
      ) : (
        <EmptyState title="No market measured for this reserve">
          {d?.notes[0] ?? (r.priceUsd === null ? 'The pool oracle returned no price, so no market was measured.' : 'No depth was measured.')}
        </EmptyState>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <StatusTable caption="Flag checks" rows={flagRows} meta={<ProvenanceChip {...CAPTURE} />} />
        <section className="rounded-md border border-line bg-surface">
          <h3 className="border-b border-line px-4 py-3 text-sm font-semibold text-ink sm:px-5">Method notes for this reserve</h3>
          <ul role="list" className="flex flex-col gap-2 px-4 py-3 text-xs text-ink-2 sm:px-5">
            {[...r.estimates, ...(d?.notes ?? [])].map((n) => (
              <li key={n}>{n}</li>
            ))}
            {!pool.borrowingEnabled && (
              <li>
                The pool is {STATUS_TEXT[pool.statusName]?.toLowerCase() ?? pool.statusName}: Blend blocks new borrows, so the borrowable figure
                is exposure that returns only if the pool is re-activated.
              </li>
            )}
          </ul>
        </section>
      </div>
    </section>
  );
}

export function PoolView({ pool: id, asset }: { pool: string; asset: string | null }) {
  const pool = report.pools.find((p) => p.pool === id);
  if (!pool)
    return (
      <EmptyState
        title="Pool not in this capture"
        action={
          <a href={href.overview} className="text-sm text-accent hover:underline">
            Back to the fleet
          </a>
        }
      >
        The recorded capture covers {report.poolCount} pools; this id is not one of them.
      </EmptyState>
    );
  const selected = pool.reserves.find((r) => r.asset === asset) ?? pool.reserves.find((r) => r.manipulable) ?? [...pool.reserves].sort((a, b) => (b.manipulabilityRatio ?? -1) - (a.manipulabilityRatio ?? -1))[0];

  return (
    <div className="flex flex-col gap-6">
      <div className="-mb-4">
        <a href={href.overview} className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
          <ArrowLeft aria-hidden /> Fleet
        </a>
        <PageHeader
          title={poolLabel(pool)}
          lede={`Blend ${pool.version === 'v1' ? 'v1' : 'v2'} pool. Found via: ${foundVia(pool.pool)}. ${pool.reserves.length} reserves, ${pool.flaggedReserves} flagged.`}
          meta={
            <>
              <span className="inline-flex items-center gap-1.5 rounded-xs border border-line px-2 py-0.5 text-xs text-ink-2">
                {pool.borrowingEnabled ? <Play aria-hidden /> : <Pause aria-hidden />}
                {STATUS_TEXT[pool.statusName] ?? pool.statusName}
                {pool.borrowingEnabled ? ', accepting borrows' : ', new borrows blocked'}
              </span>
              <Hash value={pool.pool} />
              <ProvenanceChip {...CAPTURE} />
            </>
          }
        />
      </div>

      {!pool.borrowingEnabled && (
        <GateNotice tone="neutral" title="Exposure here is latent">
          Blend blocks new borrows while a pool is on ice or frozen. Flags and ratios still describe the oracle and market setup, which
          matters again the moment the pool is re-activated.
        </GateNotice>
      )}

      <OraclePanel pool={pool} />

      <DataTable
        caption="Reserves"
        meta={<ProvenanceChip {...CAPTURE} />}
        rows={pool.reserves}
        rowKey={(r) => r.asset}
        columns={reserveColumns(pool)}
        onRowClick={(r) => (window.location.hash = href.pool(pool.pool, r.asset).slice(1))}
      />

      {selected && <ReserveDetail pool={pool} r={selected} />}
    </div>
  );
}
