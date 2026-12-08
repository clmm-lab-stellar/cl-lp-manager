// SPDX-License-Identifier: Apache-2.0
import { GateBadge, Hash, PageHeader, ProvenanceChip, StatTile, StatusTable, type StatusRow } from '../ui/kit';
import { CAPTURE, demo, report, usd } from '../lib/data';

const coverage: StatusRow[] = [
  { id: 'sdex', name: 'SDEX order book (Horizon)', status: 'pass', statusLabel: 'Counted', detail: 'Resting asks consumed cheapest-first up to +50%. Order books are spoofable; walls may never be hit.' },
  { id: 'classic', name: 'Classic AMM pools (Horizon, constant product)', status: 'pass', statusLabel: 'Counted', detail: 'Closed-form constant-product cost with the pool fee kept in the pool (the smaller of the two conventions).' },
  { id: 'aqua-cp', name: 'Aquarius constant-product pools', status: 'pass', statusLabel: 'Counted', detail: 'Found through the Aquarius public pool list, then reserves and fee re-read on-chain by simulation.' },
  { id: 'aqua-stable', name: 'Aquarius stable-swap pools', status: 'skipped', statusLabel: 'Not modelled', detail: 'Listed per reserve, never priced (LRL-022). Their depth would raise the cost.' },
  { id: 'aqua-cl', name: 'Aquarius concentrated pools', status: 'skipped', statusLabel: 'Not modelled', detail: 'Needs tick-level liquidity (LRL-022). Listed, never priced.' },
  { id: 'sushi', name: 'Sushi V3 and Soroswap', status: 'skipped', statusLabel: 'Not read', detail: 'Not read in this version (LRL-022).' },
  { id: 'hops', name: 'Multi-hop routes (for example via XLM)', status: 'skipped', statusLabel: 'Not modelled', detail: 'Only direct pairs against the quote asset are counted.' },
  { id: 'window', name: "The feed's volume-weighting window", status: 'skipped', statusLabel: 'Not modelled', detail: 'Holding a moved price across two or more rounds costs more than one trade.' },
];

export function Method() {
  const v = demo.ammValidation;
  const p = report.params;
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Method and limits"
        lede="How a reserve gets flagged, what the cost figure counts, and what it leaves out."
        meta={
          <>
            <GateBadge kind="mainnet-read-only" />
            <GateBadge kind="unaudited" />
            <GateBadge kind="gate" gateId="G-VALUE" state="closed" />
          </>
        }
      />

      <section aria-labelledby="rule-h" className="flex max-w-prose flex-col gap-3">
        <h2 id="rule-h" className="text-xl font-semibold tracking-tight text-ink">The flag rule</h2>
        <p className="text-md text-ink-2">A reserve is flagged manipulable when all four hold:</p>
        <ol className="ml-5 list-decimal space-y-1.5 text-md text-ink-2">
          <li>It is usable collateral: enabled, with a collateral factor above zero.</li>
          <li>The pool's other reserves hold free value that could be borrowed against it.</li>
          <li>
            Its price is cheap to move (under {usd(p.cheapToMoveMaxUsd)} for +{Math.round(p.movePct * 100)}%) or thin (under {usd(p.thinAskDepthUsd)} of ask depth to
            that point).
          </li>
          <li>The oracle has no cross-source median, or its deviation bound for the asset is off.</li>
        </ol>
        <p className="text-sm text-ink-3">
          One function decides this (<code className="rounded-xs bg-sunken px-1 font-mono text-xs">src/model.ts::classify</code>), and both the
          live scan and the backtest call it. A flag means investigate, not proven: order books can be spoofed and the cost is an estimate [E] of moving every modelled venue, not a floor on manipulating the oracle (RISKS #1).
        </p>
      </section>

      <section aria-labelledby="cov-h" className="flex flex-col gap-4">
        <h2 id="cov-h" className="text-xl font-semibold tracking-tight text-ink">What the cost to move counts</h2>
        <StatusTable caption="Venue coverage" rows={coverage} />
      </section>

      <section aria-labelledby="val-h" className="flex flex-col gap-4">
        <h2 id="val-h" className="text-xl font-semibold tracking-tight text-ink">AMM maths, checked against the pool itself</h2>
        {v ? (
          <>
            <p className="max-w-prose text-md text-ink-2">
              For the Aquarius USTRY/USDC pool we computed the USDC input that moves its price +50%, then asked the pool contract's own{' '}
              <code className="rounded-xs bg-sunken px-1 font-mono text-xs">estimate_swap</code> what that input buys. A simulation, never
              submitted.
            </p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <StatTile
                label="Predicted USTRY out"
                value={(v.predictedOutStroops / 1e7).toLocaleString('en-US', { maximumFractionDigits: 4 })}
                unit="USTRY"
                provenance={{ kind: 'recorded', ledger: v.ledger, date: '2026-11-08', source: 'fixtures/amm-validation' }}
              />
              <StatTile
                label="Pool contract quote"
                value={(Number(v.contractOutStroops) / 1e7).toLocaleString('en-US', { maximumFractionDigits: 4 })}
                unit="USTRY"
                provenance={{ kind: 'recorded', ledger: v.ledger, date: '2026-11-08', source: 'estimate_swap simulation' }}
              />
              <StatTile
                label="Difference"
                value={v.diffStroops.toFixed(2)}
                unit="stroops"
                footnote="Integer rounding in the contract; 1 stroop is 0.0000001 USTRY."
                provenance={{ kind: 'recorded', ledger: v.ledger, date: '2026-11-08', source: 'fixtures/amm-validation' }}
              />
            </div>
            <p className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
              Pool <Hash value={v.pool} />, fee {v.feeBps} bps, input {(Number(v.predictedInStroops) / 1e7).toLocaleString('en-US', { maximumFractionDigits: 2 })} USDC.
            </p>
          </>
        ) : (
          <p className="text-sm text-ink-3">The validation capture is not present in this build.</p>
        )}
      </section>

      <section aria-labelledby="disc-h" className="flex max-w-prose flex-col gap-3">
        <h2 id="disc-h" className="text-xl font-semibold tracking-tight text-ink">Which pools are covered</h2>
        <p className="text-md text-ink-2">
          Discovery reads {demo.capture.discovery}. That is {demo.discovered.length} pools. The factory event index that lists every pool a factory deployed
          (stellar.expert) answered HTTP 402, payment required, on 2026-11-08, so smaller unlisted pools are not in this capture. A full
          enumeration needs an archive indexer (LRL-023).
        </p>
        <p className="text-md text-ink-2">
          Five v1 pools use oracle builds this tool does not read yet (a v1 aggregator with block and unblock, an FxDAO proxy, a
          ReflectorFusion oracle). They carry the flag "oracle not legible" instead of a guessed configuration (LRL-024).
        </p>
      </section>

      <section aria-labelledby="rep-h" className="flex flex-col gap-3">
        <h2 id="rep-h" className="text-xl font-semibold tracking-tight text-ink">Reproduce</h2>
        <pre className="overflow-x-auto rounded-sm border border-line bg-sunken p-4 font-mono text-xs leading-relaxed text-ink">
{`pnpm install
pnpm check                 # lint, typecheck, offline tests
pnpm demo:data             # replay fixtures/mainnet, no network
pnpm scan --mode live      # fresh read-only scan of mainnet (rate-limited)`}
        </pre>
        <div className="flex flex-wrap gap-2">
          <ProvenanceChip {...CAPTURE} />
        </div>
      </section>
    </div>
  );
}
