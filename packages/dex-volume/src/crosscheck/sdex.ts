// SPDX-License-Identifier: Apache-2.0
// Cross-check of the classic-trade pipeline (ledger-range resolution, Horizon /trades paging, amount parsing,
// issuer rule) on the busiest SDEX pair, XLM/USDC, over a rolling 24 h window, against:
//  (a) Stellar Expert `/market/XLM/USDC-...` trades24h / base_volume24h / counter_volume24h: an independent
//      indexer with its own ingestion of ledger meta (window = its "last 24 h" at fetch time);
//  (b) Horizon /trade_aggregations (1-minute buckets summed over the same window): Horizon's pre-aggregated
//      table, a different code path from /trades paging.
// A whole-venue, whole-day cross-check was attempted first and dropped: one UTC day of Stellar AMM trades is
// about 940,000 Horizon records (~4,700 pages [E] at the 2026-11-02 rate, 39,188 AMM trades in the 12:00 hour; ~11,000 at the 2026-11-07 rate), hours of polite paging.
import { USDC_ISSUER } from "../stellar/assets.ts";
import { amountToStroops, horizonAssetParams, ledgerRangeForWindow, tradeAggregations, tradesInRange, type HorizonTrade } from "../stellar/horizon.ts";
import { isIssuerTrade } from "../adapters/classicTrades.ts";
import type { HarnessContext } from "../harness/types.ts";

const XLM_A = { type: "native" };
const USDC_A = { type: "credit_alphanum4", code: "USDC", issuer: USDC_ISSUER };

export interface PairSide {
  trades: number;
  pages: number;
  xlmStroops: string;
  usdcStroops: string;
  issuerTrades: number;
}

export interface PairCrosscheck {
  pair: "XLM/USDC";
  stellarExpert: { fetchedAt: string; trades24h: number; base_volume24h: number; counter_volume24h: number };
  window: { start: number; end: number; startIso: string; endIso: string; fromLedger: number; toLedger: number };
  ours: { orderbook: PairSide; liquidity_pool: PairSide };
  horizonTradeAggregations: { buckets: number; trades: number; base_volume: number; counter_volume: number };
  comparisons: Array<{ what: string; ours: number; theirs: number; diffPct: number }>;
}

/** Amounts of one trade as (XLM, USDC), whichever side Horizon put them on. */
export function pairAmounts(t: HorizonTrade): { xlm: bigint; usdc: bigint } {
  if (t.base_asset_type === "native") return { xlm: amountToStroops(t.base_amount), usdc: amountToStroops(t.counter_amount) };
  if (t.counter_asset_type === "native") return { xlm: amountToStroops(t.counter_amount), usdc: amountToStroops(t.base_amount) };
  throw new Error(`trade ${t.id} is not XLM/USDC`);
}

async function side(ctx: HarnessContext, range: { fromLedger: number; toLedger: number }, type: "orderbook" | "liquidity_pool"): Promise<PairSide> {
  const stats = { pages: 0 };
  const q = `${horizonAssetParams("base", XLM_A)}&${horizonAssetParams("counter", USDC_A)}`;
  let trades = 0;
  let xlm = 0n;
  let usdc = 0n;
  let issuer = 0;
  for await (const t of tradesInRange(ctx.http, ctx.horizonUrl, range, type, stats, q)) {
    trades++;
    const a = pairAmounts(t);
    xlm += a.xlm;
    usdc += a.usdc;
    if (isIssuerTrade(t)) issuer++;
  }
  return { trades, pages: stats.pages, xlmStroops: xlm.toString(), usdcStroops: usdc.toString(), issuerTrades: issuer };
}

export const pct = (ours: number, theirs: number): number => (theirs === 0 ? (ours === 0 ? 0 : Infinity) : Math.round(((ours - theirs) / theirs) * 1e4) / 100);

export async function crosscheckXlmUsdc(ctx: HarnessContext): Promise<PairCrosscheck> {
  const marketUrl = `${ctx.stellarExpertUrl}/market/XLM/USDC-${USDC_ISSUER}-1`;
  const fetchedAt = new Date();
  const m = await ctx.http.uncached().getJson<{ trades24h: number; base_volume24h: number; counter_volume24h: number }>(marketUrl);
  const end = Math.floor(fetchedAt.getTime() / 60_000) * 60; // minute-aligned, for 1-minute aggregation buckets
  const start = end - 86_400;
  const range = await ledgerRangeForWindow(ctx.http, ctx.horizonUrl, start, end);
  const orderbook = await side(ctx, range, "orderbook");
  const liquidity_pool = await side(ctx, range, "liquidity_pool");
  const agg = await tradeAggregations(ctx.http, ctx.horizonUrl, XLM_A, USDC_A, start, end, 60_000);
  const h = agg.reduce((s, r) => ({ trades: s.trades + Number(r.trade_count), base: s.base + Number(r.base_volume), counter: s.counter + Number(r.counter_volume) }), { trades: 0, base: 0, counter: 0 });

  const all = {
    trades: orderbook.trades + liquidity_pool.trades,
    xlm: Number(BigInt(orderbook.xlmStroops) + BigInt(liquidity_pool.xlmStroops)) / 1e7,
    usdc: Number(BigInt(orderbook.usdcStroops) + BigInt(liquidity_pool.usdcStroops)) / 1e7,
  };
  const ob = { trades: orderbook.trades, xlm: Number(orderbook.xlmStroops) / 1e7, usdc: Number(orderbook.usdcStroops) / 1e7 };
  const se = { trades: m.trades24h, xlm: m.base_volume24h / 1e7, usdc: m.counter_volume24h / 1e7 };
  const comparisons: PairCrosscheck["comparisons"] = [];
  for (const [label, ours] of [["order book + pools", all], ["order book only", ob]] as const) {
    comparisons.push({ what: `trades (${label}) vs Stellar Expert trades24h`, ours: ours.trades, theirs: se.trades, diffPct: pct(ours.trades, se.trades) });
    comparisons.push({ what: `XLM volume (${label}) vs Stellar Expert base_volume24h`, ours: ours.xlm, theirs: se.xlm, diffPct: pct(ours.xlm, se.xlm) });
    comparisons.push({ what: `USDC volume (${label}) vs Stellar Expert counter_volume24h`, ours: ours.usdc, theirs: se.usdc, diffPct: pct(ours.usdc, se.usdc) });
    comparisons.push({ what: `trades (${label}) vs Horizon trade_aggregations`, ours: ours.trades, theirs: h.trades, diffPct: pct(ours.trades, h.trades) });
    comparisons.push({ what: `USDC volume (${label}) vs Horizon trade_aggregations counter_volume`, ours: ours.usdc, theirs: h.counter, diffPct: pct(ours.usdc, h.counter) });
  }
  return {
    pair: "XLM/USDC",
    stellarExpert: { fetchedAt: fetchedAt.toISOString(), trades24h: m.trades24h, base_volume24h: m.base_volume24h, counter_volume24h: m.counter_volume24h },
    window: { start, end, startIso: new Date(start * 1000).toISOString(), endIso: new Date(end * 1000).toISOString(), ...range },
    ours: { orderbook, liquidity_pool },
    horizonTradeAggregations: { buckets: agg.length, trades: h.trades, base_volume: h.base, counter_volume: h.counter },
    comparisons,
  };
}
