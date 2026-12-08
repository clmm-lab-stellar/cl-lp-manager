// SPDX-License-Identifier: Apache-2.0
// Method and cross-check: the counting rules, the full cross-check table, pool discovery and pricing.
import type { ReactNode } from 'react';
import { DataTable, GateNotice, PageHeader, ProvenanceChip, StatusLabel, formatLedger, type Column } from '../ui/kit';
import { CROSSCHECK_PROVENANCE, DATA, amount, int, type Comparison } from '../lib/data';

const RULES: Array<{ term: string; body: ReactNode }> = [
  {
    term: 'A window is a ledger range',
    body: 'Each UTC window maps to an exact half-open ledger range by a ledger-close search on Horizon. Every source (Horizon trades, RPC events) reads the same range, so nothing is counted twice at the edges.',
  },
  {
    term: 'One side per trade',
    body: 'Each trade or swap counts once, on its USDC, EURC or XLM leg (in that order of preference), as DefiLlama counts one token per swap. Trades between two other assets are not counted and are reported as such.',
  },
  {
    term: 'Issuer trades are not volume',
    body: 'If the issuer of either traded asset is a party to the trade, it is treated as issuance or redemption routed through the order book, not trading between holders. Those trades are excluded and counted in the diagnostics.',
  },
  {
    term: 'Soroban swaps come from contract events',
    body: 'Sushi Stellar and Phoenix pools are found from their factory contracts; swaps are read from Stellar RPC getEvents (about 7 days of retention). Phoenix emits one event per field, which are re-assembled per transaction and pool.',
  },
  {
    term: 'Missing data throws',
    body: 'A window Horizon has not ingested, an RPC window outside retention, or an event that does not decode raises an error. A zero is never stored for missing data (DefiLlama rule).',
  },
  {
    term: 'Replayable',
    body: 'Every request is cached with its URL, body and fetch time. Fixture sets replay offline and the test suite fails on any network access.',
  },
];

function reading(c: Comparison): { status: 'pass' | 'warn' | 'skipped'; label: string } {
  if (c.what.includes('order book only')) return { status: 'skipped', label: 'Reference: order book alone' };
  if (c.what.includes('Horizon')) return Math.abs(c.diffPct) < 0.005 ? { status: 'pass', label: 'Exact match' } : { status: 'warn', label: 'Differs' };
  return { status: 'warn', label: 'Gap open (DLA-017)' };
}

function fmt(n: number): string {
  return Number.isInteger(n) ? int(n) : amount(n);
}

export function Method() {
  const cc = DATA.crosscheck;
  const reg = DATA.poolRegistry;
  const cols: Column<Comparison>[] = [
    { key: 'what', header: 'Comparison', cell: (c) => c.what },
    { key: 'ours', header: 'Ours', numeric: true, cell: (c) => fmt(c.ours), sortValue: (c) => c.ours },
    { key: 'theirs', header: 'Theirs', numeric: true, cell: (c) => fmt(c.theirs), sortValue: (c) => c.theirs },
    { key: 'diff', header: 'Difference', numeric: true, cell: (c) => `${c.diffPct > 0 ? '+' : ''}${c.diffPct.toFixed(2)}%`, sortValue: (c) => c.diffPct },
    {
      key: 'reading',
      header: 'Reading',
      hideOnMobile: true,
      cell: (c) => {
        const r = reading(c);
        return <StatusLabel status={r.status} label={r.label} />;
      },
    },
  ];
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Method and cross-check"
        lede="How a window becomes a volume figure, and how far that figure agrees with independent sources."
        meta={<ProvenanceChip {...CROSSCHECK_PROVENANCE} />}
      />

      <section aria-labelledby="rules" className="flex flex-col gap-4">
        <h2 id="rules" className="text-xl font-semibold tracking-tight text-ink">
          Counting rules
        </h2>
        <dl className="grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-2">
          {RULES.map((r) => (
            <div key={r.term} className="border-t border-line pt-3">
              <dt className="text-sm font-semibold text-ink">{r.term}</dt>
              <dd className="mt-1 max-w-prose text-sm text-ink-2">{r.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="xcheck" className="flex flex-col gap-3 border-t border-line pt-8">
        <h2 id="xcheck" className="text-xl font-semibold tracking-tight text-ink">
          Cross-check: {cc.pair}, 24 hours
        </h2>
        <p className="max-w-prose text-sm text-ink-2">
          The same paging code every classic adapter uses read {int(Object.values(cc.ours).reduce((s, o) => s + o.trades, 0))} {cc.pair} trades in ledgers{' '}
          {formatLedger(cc.window.fromLedger)} to {formatLedger(cc.window.toLedger - 1)} ({cc.window.startIso.slice(0, 16).replace('T', ' ')} to{' '}
          {cc.window.endIso.slice(0, 16).replace('T', ' ')} UTC). It was compared with Horizon&rsquo;s own one-minute trade aggregations ({int(cc.aggregations.buckets)}{' '}
          buckets) and with a Stellar Expert market snapshot taken at {cc.stellarExpertFetchedAt.slice(11, 16)} UTC.
        </p>
        <DataTable
          caption="All comparisons from the recorded run"
          meta={<ProvenanceChip {...CROSSCHECK_PROVENANCE} />}
          columns={cols}
          rows={cc.comparisons}
          rowKey={(c) => c.what}
        />
        <p className="max-w-prose text-xs text-ink-3 sm:hidden">The table scrolls sideways: swipe it to see the Theirs and difference columns.</p>
        <p className="max-w-prose text-xs text-ink-3">
          The order-book-only rows show that Horizon&rsquo;s aggregation includes liquidity-pool trades. Candidates for the Stellar Expert gap: a different or
          hour-aligned 24 h window on its side, or Soroban swaps included in its market stats. Neither is confirmed. Re-running this check now depends on Stellar
          Expert&rsquo;s market endpoint, which was not re-probed after its contract-events endpoint started returning HTTP 402.
        </p>
      </section>

      <section aria-labelledby="registry" className="flex flex-col gap-3 border-t border-line pt-8">
        <h2 id="registry" className="text-xl font-semibold tracking-tight text-ink">
          Finding Soroban pools after Stellar Expert closed
        </h2>
        <GateNotice tone="warning" title="Stellar Expert's contract-events endpoint returned HTTP 402 Payment Required on 2026-11-08.">
          The project does not pay, sign up or work around access controls. Pools are now listed from a committed snapshot of the Stellar Expert factory events
          recorded on 2026-11-03 ({reg.factories.map((f) => `${f.events} events`).join(' and ')}), covering every ledger up to {formatLedger(reg.coveredThroughLedger)}, plus
          factory events read from Stellar RPC for every later ledger. RPC keeps about 7 days, so the snapshot must be refreshed from a full-history source before
          that ledger leaves retention (DLA-025). The adapter throws, rather than undercounting, once it does.
        </GateNotice>
        <div>
          <ProvenanceChip
            kind="fixture"
            date={reg.capturedAt}
            source={reg.provenanceFile}
            note={`Covered through ledger ${formatLedger(reg.coveredThroughLedger)}. ${reg.coverageRule}`}
          />
        </div>
      </section>

      <section aria-labelledby="prices" className="flex flex-col gap-3 border-t border-line pt-8">
        <h2 id="prices" className="text-xl font-semibold tracking-tight text-ink">
          Prices
        </h2>
        <p className="max-w-prose text-sm text-ink-2">
          The upstream adapters return token amounts; DefiLlama converts them to USD on its own servers. To show a dollar figure here, the harness prices the three
          counted assets from on-chain data only: USDC at $1, XLM and EURC at their volume-weighted price against USDC on the SDEX over the same window. These local
          USD figures are a measurement aid and will not equal DefiLlama&rsquo;s published numbers.
        </p>
      </section>
    </div>
  );
}
