// SPDX-License-Identifier: Apache-2.0
import { ArrowRight } from '@phosphor-icons/react';
import { DataTable, GateNotice, Hash, PageHeader, ProvenanceChip, StatTile, StatusTable, type StatusRow } from '../ui/kit';
import { BACKTEST, CAPTURE, demo, FLAG_TEXT, ratio, report, usd, usdCompact, type Flag } from '../lib/data';
import { href } from '../lib/route';

const FLAGS: Flag[] = ['NO_CROSS_SOURCE_MEDIAN', 'SINGLE_SOURCE', 'DEVIATION_UNBOUNDED', 'THIN_ASK_DEPTH', 'CHEAP_TO_MOVE'];

function decisionRows(flags: Flag[], manipulable: boolean, hypothetical = false): StatusRow[] {
  return [
    ...FLAGS.map((f): StatusRow => {
      const on = flags.includes(f);
      return { id: f, name: FLAG_TEXT[f].label, status: on ? 'warn' : 'pass', statusLabel: on ? 'Raised' : 'Clear' };
    }),
    {
      id: 'verdict',
      name: <span className="font-semibold">Verdict</span>,
      status: manipulable ? 'fail' : 'pass',
      statusLabel: manipulable ? 'Manipulable' : 'Not flagged',
      detail: manipulable
        ? 'Usable collateral, value to borrow, cheap or thin market, no median.'
        : hypothetical
          ? 'Hypothetical: a cross-source median plus an armed bound clears the flag.'
          : 'A cross-source median plus an armed bound clears the flag.',
    },
  ];
}

export function Backtest() {
  const bt = demo.backtest;
  const est = (k: string) => k in bt.estimatedFields;
  const ustryNow = report.pools.find((p) => p.pool === bt.pool)?.reserves.find((r) => r.asset === bt.reserve.asset);
  const ybx = report.pools.find((p) => p.pool === bt.pool);

  const inputs: { field: string; value: React.ReactNode; basis: string; estimated: boolean }[] = [
    { field: 'Pool', value: <Hash value={bt.pool} />, basis: 'Blend v2 YieldBlox pool, on-chain id', estimated: false },
    { field: 'Oracle', value: 'Blend aggregator, 1 source, no median', basis: 'On-chain oracle path in the incident trace', estimated: false },
    { field: 'USTRY max_dev', value: '10%', basis: 'Aggregator storage; armed, but compared only consecutive windows', estimated: false },
    { field: 'USTRY collateral factor', value: bt.reserve.cFactor.toFixed(2), basis: bt.estimatedFields['ustryReserve.cFactor'] ?? '', estimated: est('ustryReserve.cFactor') },
    { field: 'Pre-attack reference price', value: `$${bt.book.referencePrice}`, basis: 'Normal USTRY price in USDC before the attack', estimated: false },
    {
      field: 'Ask depth near the real price',
      value: `Fewer than ${bt.book.askDepthBoundAsset} USTRY`,
      basis: bt.estimatedFields['ustryBook.askDepthBoundAsset'] ?? '',
      estimated: est('ustryBook.askDepthBoundAsset'),
    },
    {
      field: 'Value borrowed in the incident (proxy for borrowable)',
      value: `About ${usdCompact(bt.poolBorrowableOtherUsd)}`,
      basis: bt.estimatedFields['poolBorrowableOtherUsd'] ?? '',
      estimated: est('poolBorrowableOtherUsd'),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="YieldBlox, 2026-02-22: would the scan have caught it?"
        lede="The reconstructed incident configuration, run through the same rule the live scan uses."
        meta={<ProvenanceChip {...BACKTEST} />}
      />

      <section aria-labelledby="what-h" className="flex max-w-prose flex-col gap-3 text-md text-ink-2">
        <h2 id="what-h" className="text-xl font-semibold tracking-tight text-ink">What happened</h2>
        <p>
          On 2026-02-22 the YieldBlox DAO pool on Blend v2 was drained of about $10.2M to $10.97M. Its oracle adapter priced USTRY from a
          single Reflector feed with no cross-source median and no liquidity floor. The USTRY/USDC order book held fewer than 5 USTRY of
          asks near the real price of about $1.06, so a tiny trade printed USTRY near $106.74, roughly 100 times its value.
        </p>
        <p>
          The pool then valued the attacker's USTRY collateral at the poisoned price and let it borrow about $10.86M of USDC and XLM. The
          deviation check (max_dev 10) was armed, but it compared each round only with the one before, and both carried the moved price.
        </p>
        <p className="text-sm text-ink-3">
          Sources: {bt.sources.map((s, i) => (
            <span key={s}>
              {i > 0 && '; '}
              {s.replace(/^https:\/\//, '')}
            </span>
          ))}
          .
        </p>
      </section>

      <section aria-labelledby="num-h" className="flex flex-col gap-4">
        <h2 id="num-h" className="text-xl font-semibold tracking-tight text-ink">The numbers the rule saw</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <StatTile
            hero
            label="Cost to push USTRY +50%: upper bound"
            value={`Under ${usd(bt.costToMove.costUpperBoundUsd)}`}
            footnote={`Fewer than ${bt.costToMove.askDepthBoundAsset} USTRY of asks, all priced at the +50% target (${bt.costToMove.targetPrice.toFixed(4)}); the rest of the move needs no counterparty. No ledger holds this book.`}
            provenance={BACKTEST}
          />
          <StatTile
            label="Value borrowed in the incident"
            value={`About ${usdCompact(bt.poolBorrowableOtherUsd)}`}
            footnote="The reported total, used as a proxy for what was borrowable against USTRY. Not recomputed from a price."
            provenance={BACKTEST}
          />
          <StatTile
            label="Prize to cost ratio: lower bound"
            value={`Over ${ratio(Math.floor(bt.costToMove.ratioLowerBound / 1000) * 1000)}`}
            footnote="Borrowed value over the cost upper bound, so the true ratio is at least this."
            provenance={BACKTEST}
          />
        </div>
      </section>

      <section aria-labelledby="dec-h" className="flex flex-col gap-4">
        <h2 id="dec-h" className="text-xl font-semibold tracking-tight text-ink">The decision, and the counterfactual</h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <StatusTable caption="As configured on 2026-02-22" rows={decisionRows(bt.incident.flags as Flag[], bt.incident.manipulable)} meta={<ProvenanceChip {...BACKTEST} />} />
          <StatusTable
            caption={`Same thin market, ${bt.counterfactual.oracle.sourceCount} sources with a median and max_dev ${bt.counterfactual.oracle.maxDevPct}`}
            rows={decisionRows(bt.counterfactual.result.flags as Flag[], bt.counterfactual.result.manipulable, true)}
            meta={<ProvenanceChip kind="estimate" source="hypothetical, src/backtest.ts" note="Hypothetical hardened oracle, not a real configuration; the market inputs are unchanged." />}
          />
        </div>
        <p className="max-w-prose text-sm text-ink-2">
          Both verdicts come from <code className="rounded-xs bg-sunken px-1 font-mono text-xs">model.ts::classify</code>, the function the live
          scan calls for every mainnet reserve, run through <code className="rounded-xs bg-sunken px-1 font-mono text-xs">backtest.ts::runBacktest</code>, which is also what the test suite asserts on every run. The flags can only fire more strongly on the true, smaller depth.
        </p>
      </section>

      <section aria-labelledby="in-h" className="flex flex-col gap-4">
        <DataTable
          caption={<span id="in-h">Reconstructed inputs</span>}
          meta={<ProvenanceChip {...BACKTEST} />}
          rows={inputs}
          rowKey={(r) => r.field}
          columns={[
            { key: 'field', header: 'Input', cell: (r) => r.field },
            { key: 'value', header: 'Value', cell: (r) => r.value },
            {
              key: 'basis',
              header: 'Basis',
              cell: (r) => (
                <span className={r.estimated ? 'text-serious-ink' : 'text-ink-2'}>
                  {r.estimated && <span className="mr-1.5 font-mono text-2xs">[E]</span>}
                  {r.basis}
                </span>
              ),
            },
          ]}
        />
        <GateNotice tone="neutral" title="What this backtest does not show">
          The reconstruction is SDEX-only: Horizon does not serve historical AMM reserves, so AMM depth at the incident ledger is not
          counted. Three inputs are estimates [E], marked above. The flag does not hinge on the exact collateral factor: any value above zero makes
          USTRY usable collateral.
        </GateNotice>
      </section>

      <section aria-labelledby="now-h" className="flex flex-col gap-3 border-t border-line pt-8">
        <h2 id="now-h" className="text-xl font-semibold tracking-tight text-ink">USTRY in the same pool today</h2>
        {ustryNow && ybx ? (
          <>
            <p className="max-w-prose text-md text-ink-2">
              Collateral factor {ustryNow.cFactor.toFixed(2)}, so USTRY can no longer back a borrow, and the pool is {ybx.statusName.replace('_', ' ')}.
              Pushing every modelled USTRY venue +50% now costs an estimated {ustryNow.costToManipulateUsd === null ? 'unknown amount' : usd(ustryNow.costToManipulateUsd)},
              of which {ustryNow.depth?.sdexCostToMoveUp == null ? 'none' : usd(ustryNow.depth.sdexCostToMoveUp)} on the SDEX and the rest in AMM pools.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <ProvenanceChip {...CAPTURE} />
              <a href={href.pool(bt.pool, bt.reserve.asset)} className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">
                Open the reserve <ArrowRight aria-hidden />
              </a>
            </div>
          </>
        ) : (
          <p className="text-sm text-ink-3">USTRY is not in the recorded capture of this pool.</p>
        )}
      </section>
    </div>
  );
}
