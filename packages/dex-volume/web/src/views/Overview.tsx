// SPDX-License-Identifier: Apache-2.0
// Overview: the cross-check as the signature figure, measured volume per venue for each recorded window,
// what is deliberately not counted, and the state of every check.
import { useMemo, useState } from 'react';
import { ArrowRight } from '@phosphor-icons/react';
import {
  ChartFrame,
  DataTable,
  GateNotice,
  ProjectHero,
  ProvenanceChip,
  RankedBars,
  StatTile,
  StatusTable,
  UnknownValue,
  cn,
  formatLedger,
  type Column,
  type StatusRow,
} from '../ui/kit';
import { Gates } from './Gates';
import {
  CROSSCHECK_PROVENANCE,
  DATA,
  amount,
  int,
  usd,
  usdExact,
  venueName,
  windowLabel,
  windowLength,
  windowProvenance,
  type MeasuredWindow,
  type VenueResult,
} from '../lib/data';

const MEASURABLE = DATA.venues.filter((v) => v.status === 'works').map((v) => v.slug);

function defaultWindow(): MeasuredWindow {
  // Most recent window that covers every working venue; otherwise the most recent window.
  const full = [...DATA.windows].reverse().find((w) => MEASURABLE.every((s) => w.results.some((r) => r.slug === s)));
  const w = full ?? DATA.windows[DATA.windows.length - 1];
  if (!w) throw new Error('demo.json has no windows');
  return w;
}

const aggTradesCheck = DATA.crosscheck.comparisons.find((c) => c.what.startsWith('trades (order book + pools) vs Horizon'));
const aggUsdcCheck = DATA.crosscheck.comparisons.find((c) => c.what.startsWith('USDC volume (order book + pools) vs Horizon'));

const seTradesCheck = DATA.crosscheck.comparisons.find((c) => c.what.startsWith('trades (order book + pools) vs Stellar Expert'));
const seUsdcCheck = DATA.crosscheck.comparisons.find((c) => c.what.startsWith('USDC volume (order book + pools) vs Stellar Expert'));

export function Overview() {
  const [id, setId] = useState(() => defaultWindow().id);
  const w = DATA.windows.find((x) => x.id === id) ?? defaultWindow();
  return (
    <div className="flex flex-col gap-10">
      <ProjectHero
        code="DLA"
        name="Stellar DEX volume, measured"
        family="Markets and liquidity data"
        lede="DefiLlama-shaped volume adapters for four Stellar venues, replayed on recorded mainnet data and checked against Horizon."
        gates={<Gates />}
        actions={
          <>
            <a
              href="#/live"
              className="inline-flex h-8 items-center gap-1.5 rounded-sm bg-accent px-3 text-sm font-medium text-ink-inverse inset-shadow-highlight transition-[filter,transform] duration-[120ms] ease-settle hover:brightness-110 active:translate-y-px"
            >
              Live sample
              <ArrowRight weight="bold" aria-hidden />
            </a>
            <a
              href="#/method"
              className="inline-flex h-8 items-center rounded-sm border border-line-strong bg-surface px-3 text-sm font-medium text-ink transition-colors duration-[120ms] ease-settle hover:bg-sunken"
            >
              Read the method
            </a>
          </>
        }
        figure={{
          label: `${DATA.crosscheck.pair}, 24 h: our trade pipeline vs Horizon's own aggregation`,
          value: aggTradesCheck ? `${aggTradesCheck.diffPct.toFixed(2)}%` : null,
          unit: 'difference',
          missingReason: 'Cross-check summary missing from the fixtures.',
          footnote:
            aggTradesCheck && aggUsdcCheck ? (
              <>
                {`${int(aggTradesCheck.ours)} of ${int(aggTradesCheck.theirs)} trades and ${amount(aggUsdcCheck.ours)} USDC on both sides, order book and pools, ${formatLedger(DATA.crosscheck.window.toLedger - DATA.crosscheck.window.fromLedger)} ledgers. `}
                This checks that trade paging is complete, not that the volume is accurate: both sides come from Horizon.
                {seTradesCheck && seUsdcCheck
                  ? ` Against Stellar Expert, an independent source, our figures are ${Math.abs(seTradesCheck.diffPct).toFixed(2)}% lower on trades and ${Math.abs(seUsdcCheck.diffPct).toFixed(2)}% lower on USDC volume, and that gap is unexplained (DLA-017).`
                  : ''}
              </>
            ) : undefined,
          provenance: <ProvenanceChip {...CROSSCHECK_PROVENANCE} />,
        }}
      />

      <section aria-labelledby="by-venue" className="flex flex-col gap-5 border-t border-line pt-8">
        <div className="flex flex-col gap-1">
          <h2 id="by-venue" className="text-xl font-semibold tracking-tight text-ink">
            Volume by venue
          </h2>
          <p className="max-w-prose text-sm text-ink-2">
            Each window is a separate recorded capture. Windows have different lengths, so compare venues within a window, not across.
          </p>
        </div>
        <WindowPicker value={w.id} onChange={setId} />
        <WindowView w={w} />
      </section>

      <AllWindowsTable />

      <IssuerFinding />

      <ChecksSummary />
    </div>
  );
}

function WindowPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Measured window" className="flex flex-wrap gap-1.5">
      {DATA.windows.map((w) => {
        const on = w.id === value;
        return (
          <button
            key={w.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(w.id)}
            className={cn(
              'flex flex-col items-start rounded-sm border px-3 py-1.5 text-left transition-colors duration-[120ms] ease-settle',
              on ? 'border-accent/50 bg-accent-wash' : 'border-line bg-surface hover:bg-sunken',
            )}
          >
            <span className={cn('text-sm font-medium tabular', on ? 'text-accent' : 'text-ink')}>{windowLabel(w)}</span>
            <span className="text-xs text-ink-3">
              {windowLength(w)}, {w.results.length} of {MEASURABLE.length} venues
            </span>
          </button>
        );
      })}
    </div>
  );
}

function WindowView({ w }: { w: MeasuredWindow }) {
  const prov = windowProvenance(w);
  const total = w.results.reduce((s, r) => s + r.usd, 0);
  const events = w.results.reduce((s, r) => s + (r.events ?? 0), 0);
  const counted = w.results.reduce((s, r) => s + (r.counted ?? 0), 0);
  const missing = MEASURABLE.filter((s) => !w.results.some((r) => r.slug === s));
  const xlm = w.prices.XLM;
  const bars = w.results.map((r) => ({ key: r.slug, label: venueName(r.slug), text: venueName(r.slug), value: r.usd }));
  const fallback = w.results.some((r) => r.poolSource && r.poolSource !== 'stellar-expert');

  return (
    <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <ChartFrame
        title="Counted volume by venue"
        subtitle={`Local USD, ${windowLabel(w)} (${windowLength(w)}). One side per trade: the USDC, EURC or XLM leg.`}
        provenance={<ProvenanceChip {...prov} />}
        table={<VenueTable w={w} />}
      >
        <RankedBars bars={bars} format={usd} unit="USD" labelWidth="9rem" />
        {missing.length > 0 && (
          <p className="mt-4 border-t border-line pt-3 text-xs text-ink-3">
            Not captured in this window: {missing.map(venueName).join(', ')}. One UTC day of Stellar AMM trades is thousands of Horizon pages (the 2026-11-07 12:00 hour alone was 469 pages of 200), so full days were
            captured for the Soroban venues only.
          </p>
        )}
        {fallback && (
          <p className="mt-3 text-xs text-ink-3">
            Soroban pools in this window were listed from the committed pool registry snapshot plus RPC factory events, because Stellar Expert now returns HTTP
            402 for contract events.
          </p>
        )}
      </ChartFrame>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1">
        <StatTile
          label="Counted volume, venues captured in this window"
          value={total}
          format={usd}
          footnote={`Sum over ${w.results.length} venue${w.results.length === 1 ? '' : 's'}. Local USD, not DefiLlama's price feed.`}
          provenance={prov}
        />
        <StatTile
          label="Trades and swaps counted"
          value={`${int(counted)} of ${int(events)}`}
          footnote={`${int(events - counted)} not counted: no USDC, EURC or XLM leg, or an issuer on one side.`}
          provenance={prov}
        />
        <StatTile
          label="XLM price used for this window"
          value={xlm ?? null}
          format={(n) => `$${n.toFixed(5)}`}
          missing={{ kind: 'unavailable', reason: 'No venue in this window counted XLM, so no XLM price was needed.' }}
          footnote="Volume-weighted XLM/USDC price on the SDEX over the same window (Horizon trade aggregations)."
          provenance={prov}
          className="sm:col-span-2 xl:col-span-1"
        />
      </div>
    </div>
  );
}

function VenueTable({ w }: { w: MeasuredWindow }) {
  const cols: Column<VenueResult>[] = [
    { key: 'venue', header: 'Venue', cell: (r) => venueName(r.slug), sortValue: (r) => venueName(r.slug) },
    { key: 'usd', header: 'Local USD', numeric: true, cell: (r) => <span title={usdExact(r.usd)}>{usd(r.usd)}</span>, sortValue: (r) => r.usd },
    {
      key: 'counted',
      header: 'Counted',
      numeric: true,
      cell: (r) => (r.counted === null || r.events === null ? <UnknownValue reason="Not in diagnostics." /> : `${int(r.counted)} / ${int(r.events)}`),
      sortValue: (r) => r.counted ?? -1,
    },
    {
      key: 'legs',
      header: 'Core legs',
      hideOnMobile: true,
      cell: (r) =>
        r.byToken.length === 0 ? (
          <span className="text-ink-3">No counted {r.eventWord} in this window</span>
        ) : (
          r.byToken.map((t) => `${amount(t.units)} ${t.symbol}`).join(', ')
        ),
    },
  ];
  return <DataTable dense columns={cols} rows={w.results} rowKey={(r) => r.slug} initialSort={{ key: 'usd', dir: 'desc' }} />;
}

interface Row {
  key: string;
  w: MeasuredWindow;
  r: VenueResult;
}

function AllWindowsTable() {
  const rows: Row[] = useMemo(() => DATA.windows.flatMap((w) => w.results.map((r) => ({ key: `${w.id}/${r.slug}`, w, r }))), []);
  const cols: Column<Row>[] = [
    {
      key: 'window',
      header: 'Window',
      cell: ({ w }) => {
        const [date, rest] = windowLabel(w).split(', ');
        return (
          <span className="flex flex-col tabular">
            <span className="whitespace-nowrap">{date}</span>
            <span className="whitespace-nowrap text-xs text-ink-3">{rest}</span>
          </span>
        );
      },
      sortValue: ({ w }) => w.start,
    },
    { key: 'venue', header: 'Venue', cell: ({ r }) => <span className="whitespace-nowrap">{venueName(r.slug)}</span>, sortValue: ({ r }) => venueName(r.slug) },
    { key: 'usd', header: 'Local USD', numeric: true, cell: ({ r }) => <span title={usdExact(r.usd)}>{usd(r.usd)}</span>, sortValue: ({ r }) => r.usd },
    {
      key: 'counted',
      header: 'Counted',
      numeric: true,
      cell: ({ r }) => (r.counted === null || r.events === null ? <UnknownValue reason="Not in diagnostics." /> : `${int(r.counted)} / ${int(r.events)} ${r.eventWord}`),
      sortValue: ({ r }) => r.counted ?? -1,
    },
    {
      key: 'nocore',
      header: 'No core leg',
      numeric: true,
      hideOnMobile: true,
      cell: ({ r }) => (r.noCoreAsset === null ? <UnknownValue reason="Not in diagnostics." /> : int(r.noCoreAsset)),
      sortValue: ({ r }) => r.noCoreAsset ?? -1,
    },
    {
      key: 'issuer',
      header: 'Issuer excluded',
      numeric: true,
      hideOnMobile: true,
      cell: ({ r }) => (r.issuerExcluded === null ? <span className="text-ink-3">Not applicable</span> : int(r.issuerExcluded)),
      sortValue: ({ r }) => r.issuerExcluded ?? -1,
    },
    {
      key: 'ledgers',
      header: 'Ledgers',
      mono: true,
      hideOnMobile: true,
      cell: ({ r }) =>
        r.fromLedger === null || r.toLedger === null ? (
          <UnknownValue reason="Not in diagnostics." />
        ) : (
          <span className="flex flex-col whitespace-nowrap">
            <span>{formatLedger(r.fromLedger)}</span>
            <span className="text-ink-3">to {formatLedger(r.toLedger - 1)}</span>
          </span>
        ),
    },
  ];
  return (
    <section aria-labelledby="all-windows" className="flex flex-col gap-3">
      <h2 id="all-windows" className="text-lg font-semibold tracking-tight text-ink">
        Every recorded window
      </h2>
      <DataTable
        caption="One row per venue per capture"
        meta={<span className="text-xs text-ink-3">{DATA.windows.length} fixture sets, replayed offline by the test suite</span>}
        columns={cols}
        rows={rows}
        rowKey={(x) => x.key}
        initialSort={{ key: 'window', dir: 'desc' }}
        footer={
          <div className="flex flex-wrap gap-2">
            {DATA.windows.map((w) => (
              <ProvenanceChip key={w.id} {...windowProvenance(w)} />
            ))}
          </div>
        }
      />
    </section>
  );
}

function IssuerFinding() {
  const f = DATA.issuerFinding;
  const w = DATA.windows.find((x) => x.id === f?.window);
  if (!f || !w) return null;
  const excludedUsd = f.usdcUnits + f.xlmUnits * (f.xlmPrice ?? 0);
  const prov = windowProvenance(w, w.results.find((r) => r.slug === 'stellar-dex'));
  return (
    <section aria-labelledby="not-counted" className="flex flex-col gap-4 border-t border-line pt-8">
      <div className="max-w-prose">
        <h2 id="not-counted" className="text-xl font-semibold tracking-tight text-ink">
          What is not volume
        </h2>
        <p className="mt-1 text-sm text-ink-2">
          In one recorded SDEX hour, the USDC issuer account traded USDC 1:1 against USDCAllow, an asset issued by a different account (GDIE&hellip;). What USDCAllow
          is has not been verified. A naive count of every trade reads {usd(f.countedUsd + excludedUsd)} for that hour. The adapters exclude any trade where the
          issuer of either asset is a party, because that is issuance or redemption routed through the order book rather than trading between holders.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <StatTile label="Counted SDEX volume, 2026-11-02 12:00-13:00 UTC" value={f.countedUsd} format={usd} provenance={prov} />
        <StatTile
          label="Excluded issuer trades, same hour"
          value={excludedUsd}
          format={usd}
          footnote={`${int(f.trades)} trades with an issuer on one side: ${amount(f.usdcUnits)} USDC and ${amount(f.xlmUnits)} XLM on the counted leg.`}
          provenance={prov}
        />
      </div>
    </section>
  );
}

function ChecksSummary() {
  const cc = DATA.crosscheck;
  const se = cc.comparisons.filter((c) => c.what.includes('(order book + pools) vs Stellar Expert'));
  const seTrades = se.find((c) => c.what.startsWith('trades'));
  const seUsdc = se.find((c) => c.what.startsWith('USDC'));
  const reg = DATA.poolRegistry;
  const rows: StatusRow[] = [
    {
      id: 'agg',
      name: 'Trade paging equals Horizon trade aggregations (XLM/USDC, 24 h)',
      status: 'pass',
      detail: `${int(aggTradesCheck?.ours ?? 0)} trades and ${amount(aggUsdcCheck?.ours ?? 0)} USDC on both sides.`,
      value: `${(aggTradesCheck?.diffPct ?? NaN).toFixed(2)}%`,
      provenance: CROSSCHECK_PROVENANCE,
    },
    {
      id: 'se',
      name: 'Agreement with Stellar Expert market stats (same pair, its 24 h)',
      status: 'warn',
      statusLabel: 'Gap open',
      detail: 'Stellar Expert reports more trades and volume. Not explained yet (DLA-017).',
      value: seTrades && seUsdc ? `${seTrades.diffPct.toFixed(2)}% trades, ${seUsdc.diffPct.toFixed(2)}% USDC` : undefined,
      provenance: CROSSCHECK_PROVENANCE,
    },
    {
      id: 'pools',
      name: 'Soroban pool discovery',
      status: 'warn',
      statusLabel: 'Fallback',
      detail: `Stellar Expert returned HTTP 402 on 2026-11-08. Pools now come from a snapshot covering ledgers up to ${formatLedger(reg.coveredThroughLedger)} plus RPC factory events, which works while that ledger is inside RPC retention (about 7 days). Refresh: DLA-025.`,
    },
    {
      id: 'dune',
      name: 'Dune SQL in the Sushi Stellar and Phoenix drafts',
      status: 'unknown',
      statusLabel: 'Never run',
      detail: 'No Dune account; agents may not sign up. The user runs it before opening those PRs (DLA-010).',
    },
    {
      id: 'broker',
      name: 'StellarBroker volume',
      status: 'skipped',
      detail: 'No public data source: the router emits no events and no stats endpoint is published (DLA-007).',
    },
  ];
  return (
    <section aria-labelledby="checks" className="flex flex-col gap-3 border-t border-line pt-8">
      <h2 id="checks" className="text-xl font-semibold tracking-tight text-ink">
        Checks and open gaps
      </h2>
      <StatusTable rows={rows} valueHeader="Difference" />
      <GateNotice tone="neutral" title="Local USD is a measurement aid, not DefiLlama's number.">
        USDC counts at $1. XLM and EURC are priced at the window&rsquo;s volume-weighted price against USDC on the SDEX. DefiLlama prices tokens on its own servers,
        so its published figures will differ.
      </GateNotice>
    </section>
  );
}
