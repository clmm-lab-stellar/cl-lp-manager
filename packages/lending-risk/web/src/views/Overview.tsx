// SPDX-License-Identifier: Apache-2.0
import { ArrowRight, Pause, Play } from '@phosphor-icons/react';
import { ChartFrame, DataTable, GateBadge, GateNotice, ProjectHero, ProvenanceChip, StatTile, UnknownValue, type Column } from '../ui/kit';
import { RiskLegend, RiskMap, type RiskPoint } from '../charts/RiskMap';
import {
  BACKTEST,
  CAPTURE,
  COST_ESTIMATE,
  demo,
  foundVia,
  poolLabel,
  ratio,
  report,
  reserveLabel,
  STATUS_TEXT,
  usd,
  usdCompact,
  type PoolAssessment,
} from '../lib/data';
import { href } from '../lib/route';

function riskPoints(): RiskPoint[] {
  const pts: RiskPoint[] = [];
  for (const p of report.pools) {
    for (const r of p.reserves) {
      const cost = r.costToManipulateUsd;
      if (!r.usableAsCollateral || cost === null || cost <= 0 || !r.borrowableAgainstUsd || r.borrowableAgainstUsd <= 0) continue;
      pts.push({
        key: `${p.pool}:${r.asset}`,
        label: `${reserveLabel(r)} in ${poolLabel(p)}`,
        sublabel: `${STATUS_TEXT[p.statusName] ?? p.statusName}, recorded ${demo.capture.finishedAt.slice(0, 10)}`,
        cost,
        borrowable: r.borrowableAgainstUsd,
        series: 'today',
        lending: p.borrowingEnabled,
        flagged: r.manipulable,
        href: href.pool(p.pool, r.asset),
      });
    }
  }
  const bt = demo.backtest;
  pts.push({
    key: 'backtest',
    label: 'USTRY in YieldBlox, 2026-02-22',
    sublabel: 'Reconstruction from cited reports; cost is an upper bound, borrowed value is a proxy [E]',
    cost: bt.costToMove.costUpperBoundUsd,
    borrowable: bt.poolBorrowableOtherUsd,
    series: 'backtest',
    lending: true,
    flagged: bt.incident.manipulable,
    href: href.backtest,
  });
  return pts;
}

const poolColumns: Column<PoolAssessment>[] = [
  {
    key: 'pool',
    header: 'Pool',
    cell: (p) => (
      <a href={href.pool(p.pool)} className="font-medium text-accent hover:underline">
        {poolLabel(p)}
      </a>
    ),
    sortValue: (p) => poolLabel(p),
  },
  { key: 'family', header: 'Found via', cell: (p) => <span className="text-ink-2">{foundVia(p.pool)}</span>, hideOnMobile: true },
  {
    key: 'status',
    header: 'Status',
    cell: (p) => (
      <span className="inline-flex items-center gap-1.5 text-ink-2">
        {p.borrowingEnabled ? <Play aria-hidden className="shrink-0 text-ink-3" /> : <Pause aria-hidden className="shrink-0 text-ink-3" />}
        {STATUS_TEXT[p.statusName] ?? p.statusName}
      </span>
    ),
    sortValue: (p) => (p.borrowingEnabled ? 0 : 1),
  },
  {
    key: 'oracle',
    header: 'Oracle',
    cell: (p) => (p.oracleResolution.kind === 'blend-oracle-aggregator' ? 'Blend aggregator' : p.oracleResolution.kind === 'sep40-other' ? 'Other SEP-40 build' : p.oracleResolution.kind),
    hideOnMobile: true,
  },
  {
    key: 'median',
    header: 'Cross-source median',
    cell: (p) =>
      p.oracleResolution.crossSourceMedian === null ? (
        <UnknownValue reason="This oracle build is not read by the tool yet (LRL-024), so whether it takes a median is unknown. The flag rule treats it as absent." />
      ) : p.oracleResolution.crossSourceMedian ? 'Yes' : 'No',
    hideOnMobile: true,
  },
  { key: 'reserves', header: 'Reserves', cell: (p) => p.reserves.length, numeric: true, sortValue: (p) => p.reserves.length },
  { key: 'flagged', header: 'Flagged', cell: (p) => p.flaggedReserves, numeric: true, sortValue: (p) => p.flaggedReserves },
  {
    key: 'ratio',
    header: 'Worst ratio',
    cell: (p) => (p.worstRatio === null ? <span className="text-ink-3">no collateral priced</span> : ratio(p.worstRatio)),
    numeric: true,
    sortValue: (p) => p.worstRatio ?? -1,
  },
];

export function Overview() {
  const pts = riskPoints();
  const today = pts.filter((p) => p.series === 'today');
  const topToday = [...today].sort((a, b) => b.borrowable / b.cost - a.borrowable / a.cost).slice(0, 2).map((p) => p.key);
  const reserves = report.pools.flatMap((p) => p.reserves);
  const flagged = reserves.filter((r) => r.manipulable).length;
  const lending = report.pools.filter((p) => p.borrowingEnabled).length;
  const bt = demo.backtest;

  return (
    <div className="flex flex-col gap-10">
      <ProjectHero
        code="LRL"
        name="Lending Risk Lab"
        family="Markets and liquidity data"
        lede="Measures what it costs to move each Blend reserve's oracle price, against the value borrowable against it."
        gates={
          <>
            <GateBadge kind="mainnet-read-only" />
            <GateBadge kind="unaudited" />
          </>
        }
        actions={
          <>
            <a href={href.backtest} className="inline-flex h-8 items-center gap-1.5 rounded-sm bg-accent px-3 text-sm font-medium text-ink-inverse inset-shadow-highlight hover:brightness-110">
              Backtest story <ArrowRight aria-hidden />
            </a>
            <a href={href.method} className="inline-flex h-8 items-center rounded-sm border border-line-strong bg-surface px-3 text-sm font-medium text-ink hover:bg-sunken">
              Method
            </a>
          </>
        }
        figure={{
          label: 'Cost to push USTRY +50% in the YieldBlox book, 2026-02-22: upper bound',
          value: `Under ${usd(bt.costToMove.costUpperBoundUsd)}`,
          footnote: `From the reported fewer-than-5 USTRY of asks. About ${usdCompact(bt.poolBorrowableOtherUsd)} was borrowed in the incident. The same rule the live scan runs flags it manipulable.`,
          provenance: <ProvenanceChip {...BACKTEST} />,
        }}
      />

      <section aria-labelledby="fleet-h" className="flex flex-col gap-4 border-t border-line pt-8">
        <div>
          <h2 id="fleet-h" className="text-xl font-semibold tracking-tight text-ink">Mainnet fleet today</h2>
          <p className="mt-1 max-w-prose text-sm text-ink-2">
            Every pool in a Blend backstop reward zone plus the pools Blend publishes by name, scanned read-only and replayed from the
            recorded capture.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <StatTile label="Pools scanned" value={report.poolCount} provenance={CAPTURE} footnote={`${demo.capture.failedPools.length} failed during capture`} />
          <StatTile label="Reserves assessed" value={reserves.length} provenance={CAPTURE} footnote={`${reserves.filter((r) => r.usableAsCollateral).length} usable as collateral today`} />
          <StatTile label="Reserves flagged manipulable" value={flagged} provenance={CAPTURE} footnote="Cheap or thin to move, no median or bound, and borrowable value behind it" />
          <StatTile label="Pools accepting new borrows" value={`${lending} of ${report.poolCount}`} provenance={CAPTURE} footnote="The rest are on ice or frozen: exposure is latent" />
        </div>
        <GateNotice
          tone="neutral"
          title="What these numbers are, and are not"
          reference={<a href={href.method} className="text-accent hover:underline">Method and limits</a>}
        >
          Each cost is an estimate [E] of pushing every modelled venue +50%: it sums the SDEX order book, classic AMM pools and Aquarius
          constant-product pools for the direct pair, and leaves out stable and concentrated pools, multi-hop routes and the feed's
          weighting. It is not a floor on manipulating the oracle itself: a feed that weights one venue heavily could be moved more
          cheaply than the sum. Discovery covers{' '}
          {demo.discovered.length} pools, not every pool the factories deployed: the factory event index answered HTTP 402 on 2026-11-08.
        </GateNotice>
      </section>

      <section aria-labelledby="map-h" className="flex flex-col gap-4">
        <h2 id="map-h" className="sr-only">Risk map</h2>
        <ChartFrame
          title="Cost to move the price vs value borrowable against it"
          subtitle={`USD, log scales. ${today.length} collateral reserves with a priced market, plus the 2026-02-22 reconstruction.`}
          legend={<RiskLegend />}
          provenance={
            <div className="flex flex-wrap gap-2">
              <ProvenanceChip {...COST_ESTIMATE} />
              <ProvenanceChip {...BACKTEST} />
            </div>
          }
          table={
            <DataTable
              rows={pts}
              rowKey={(p) => p.key}
              dense
              initialSort={{ key: 'ratio', dir: 'desc' }}
              columns={[
                { key: 'label', header: 'Reserve', cell: (p) => (p.href ? <a className="text-accent hover:underline" href={p.href}>{p.label}</a> : p.label) },
                { key: 'src', header: 'Data', cell: (p) => (p.series === 'today' ? 'Recorded capture' : 'Reconstruction [E]'), hideOnMobile: true },
                { key: 'cost', header: 'Cost +50%', cell: (p) => usd(p.cost), numeric: true, sortValue: (p) => p.cost },
                { key: 'bor', header: 'Borrowable', cell: (p) => usd(p.borrowable), numeric: true, sortValue: (p) => p.borrowable },
                { key: 'ratio', header: 'Ratio', cell: (p) => ratio(p.borrowable / p.cost), numeric: true, sortValue: (p) => p.borrowable / p.cost },
                { key: 'lend', header: 'Pool lending', cell: (p) => (p.lending ? 'Yes' : 'No'), hideOnMobile: true },
                { key: 'flag', header: 'Flagged', cell: (p) => (p.flagged ? 'Yes' : 'No') },
              ]}
            />
          }
        >
          <RiskMap points={pts} cheapThreshold={report.params.cheapToMoveMaxUsd} labelKeys={['backtest', ...topToday]} />
        </ChartFrame>
      </section>

      <section aria-labelledby="pools-h">
        <DataTable
          caption={<span id="pools-h">Pools</span>}
          meta={<ProvenanceChip {...CAPTURE} />}
          rows={report.pools}
          rowKey={(p) => p.pool}
          columns={poolColumns}
          initialSort={{ key: 'ratio', dir: 'desc' }}
          onRowClick={(p) => (window.location.hash = href.pool(p.pool).slice(1))}
        />
      </section>
    </div>
  );
}
