// SPDX-License-Identifier: Apache-2.0
// Live sample: on click, read the latest 200 order-book trades and 200 pool trades from public Horizon (two GET
// requests, read-only) and classify them with the same rules the adapters use (lib/classify.ts, tested against
// addTrade). Nothing is fetched until the viewer asks; no USD is shown because no live price source is used.
import { useRef, useState } from 'react';
import { ArrowClockwise, Broadcast } from '@phosphor-icons/react';
import { Button, DataTable, EmptyState, GateNotice, PageHeader, ProvenanceChip, Skeleton, formatLedger, type Column } from '../ui/kit';
import { summarize, type SampleSummary, type TradeLike } from '../lib/classify';
import { amount, int } from '../lib/data';

const HORIZON = 'https://horizon.stellar.org';
const LIMIT = 200;

interface HorizonTradeRow extends TradeLike {
  paging_token: string;
  ledger_close_time: string;
}

interface Sample {
  venue: 'Stellar DEX (order book)' | 'Stellar AMM (pools)';
  tradeType: 'orderbook' | 'liquidity_pool';
  url: string;
  summary: SampleSummary;
  maxLedger: number;
  minLedger: number;
}

interface LiveResult {
  fetchedAt: string;
  samples: Sample[];
}

function ledgerOf(pagingToken: string): number {
  const toid = pagingToken.split('-')[0] ?? '0';
  return Number(BigInt(toid) >> 32n);
}

async function fetchSample(tradeType: Sample['tradeType'], signal: AbortSignal): Promise<Sample> {
  const url = `${HORIZON}/trades?trade_type=${tradeType}&order=desc&limit=${LIMIT}`;
  const res = await fetch(url, { signal, headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`Horizon answered HTTP ${res.status} for ${url}`);
  const body = (await res.json()) as { _embedded?: { records?: HorizonTradeRow[] } };
  const recs = body._embedded?.records;
  if (!recs || recs.length === 0) throw new Error(`Horizon returned no trades for ${url}`);
  const ledgers = recs.map((r) => ledgerOf(r.paging_token));
  return {
    venue: tradeType === 'orderbook' ? 'Stellar DEX (order book)' : 'Stellar AMM (pools)',
    tradeType,
    url,
    summary: summarize(recs),
    maxLedger: Math.max(...ledgers),
    minLedger: Math.min(...ledgers),
  };
}

function span(s: SampleSummary): string {
  if (!s.firstLedgerCloseTime || !s.lastLedgerCloseTime) return 'Unknown';
  const secs = (Date.parse(s.lastLedgerCloseTime) - Date.parse(s.firstLedgerCloseTime)) / 1000;
  return secs < 120 ? `${Math.round(secs)} s` : `${(secs / 60).toFixed(1)} min`;
}

function units(stroops: bigint): string {
  return amount(Number(stroops) / 1e7);
}

export function LiveSample() {
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'done' | 'error'; result?: LiveResult; error?: string }>({ status: 'idle' });
  const last = useRef(0);

  const run = async () => {
    // At most one read pair every 5 s from this page (2 requests), well under the 2 req/s kit limit.
    if (Date.now() - last.current < 5000) return;
    last.current = Date.now();
    setState((s) => ({ ...s, status: 'loading' }));
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 20_000);
    try {
      const ob = await fetchSample('orderbook', ctl.signal);
      const lp = await fetchSample('liquidity_pool', ctl.signal);
      setState({ status: 'done', result: { fetchedAt: new Date().toISOString(), samples: [ob, lp] } });
    } catch (e) {
      setState((s) => ({ status: 'error', result: s.result, error: e instanceof Error ? e.message : String(e) }));
    } finally {
      clearTimeout(timer);
    }
  };

  const cols: Column<Sample>[] = [
    { key: 'venue', header: 'Venue', cell: (s) => s.venue },
    { key: 'trades', header: 'Trades read', numeric: true, cell: (s) => int(s.summary.trades) },
    { key: 'span', header: 'Time span', numeric: true, hideOnMobile: true, cell: (s) => span(s.summary) },
    { key: 'counted', header: 'Counted', numeric: true, cell: (s) => int(s.summary.counted) },
    { key: 'nocore', header: 'No core leg', numeric: true, cell: (s) => int(s.summary.noCoreAsset) },
    { key: 'issuer', header: 'Issuer', numeric: true, cell: (s) => int(s.summary.issuer) },
    {
      key: 'legs',
      header: 'Counted legs',
      hideOnMobile: true,
      cell: (s) =>
        (['USDC', 'EURC', 'XLM'] as const)
          .filter((k) => s.summary.stroops[k] > 0n)
          .map((k) => `${units(s.summary.stroops[k])} ${k}`)
          .join(', ') || <span className="text-ink-3">None counted</span>,
    },
    { key: 'ledgers', header: 'Ledgers', mono: true, hideOnMobile: true, cell: (s) => `${formatLedger(s.minLedger)} to ${formatLedger(s.maxLedger)}` },
  ];

  const r = state.result;
  const maxLedger = r ? Math.max(...r.samples.map((s) => s.maxLedger)) : undefined;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Live sample"
        lede="Read the latest classic trades from public Horizon and count them with the adapters' rules, in this browser."
        actions={
          <Button variant="primary" onClick={() => void run()} disabled={state.status === 'loading'}>
            {r ? <ArrowClockwise weight="bold" aria-hidden /> : <Broadcast weight="bold" aria-hidden />}
            {r ? 'Read again' : 'Read now'}
          </Button>
        }
        meta={
          r && maxLedger !== undefined ? (
            <ProvenanceChip
              kind="live"
              ledger={maxLedger}
              date={r.fetchedAt}
              source="horizon.stellar.org"
              note={`Two read-only GET requests: ${r.samples.map((s) => s.url).join(' and ')}`}
            />
          ) : undefined
        }
      />

      {state.status === 'error' && (
        <EmptyState
          tone="error"
          title="The live read failed"
          detail={state.error}
          action={
            <Button onClick={() => void run()}>
              <ArrowClockwise aria-hidden /> Retry
            </Button>
          }
        >
          Nothing on this page was updated.{r ? ' The table below is the previous successful read, with its own time and ledger.' : ''}
        </EmptyState>
      )}

      {state.status === 'idle' && (
        <EmptyState
          title="Nothing read yet"
          icon={<Broadcast aria-hidden />}
          action={
            <Button variant="primary" onClick={() => void run()}>
              Read now
            </Button>
          }
        >
          One click sends two read-only requests to horizon.stellar.org: the latest {LIMIT} order-book trades and the latest {LIMIT} liquidity-pool trades. This page
          does not read anything on its own.
        </EmptyState>
      )}

      {state.status === 'loading' && !r && (
        <div className="flex flex-col gap-2 rounded-md border border-line bg-surface p-4" aria-busy="true" aria-label="Reading from Horizon">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      )}

      {r && (
        <div className={state.status === 'loading' ? 'opacity-60 transition-opacity duration-200' : undefined}>
          <DataTable
            caption={`Latest ${LIMIT} trades per venue`}
            meta={<span className="text-xs text-ink-3">Same rules as the adapters, checked equal on 42,800 recorded trades</span>}
            columns={cols}
            rows={r.samples}
            rowKey={(s) => s.tradeType}
          />
        </div>
      )}

      <GateNotice tone="neutral" title="What this sample is and is not">
        It is a fixed number of the most recent trades, not a time window, so it is not a volume figure and is not comparable with the recorded windows. Amounts are
        in asset units; no live price source is used, so no USD is shown. Soroban venues are not sampled here because their pools must first be discovered from the
        factory contracts.
      </GateNotice>
    </div>
  );
}
