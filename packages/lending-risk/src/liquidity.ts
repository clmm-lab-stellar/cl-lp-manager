// SPDX-License-Identifier: Apache-2.0
// Measure the SDEX order-book liquidity behind a reserve's price and estimate the cost to move the
// executable price by a target fraction, across the SDEX order book and the modelled AMM venues
// (classic pools + Aquarius constant-product, see amm.ts). It is still a deliberate lower bound:
//   * unmodelled AMM pools (Aquarius stable/concentrated, Sushi V3, Soroswap) and multi-hop routes are
//     not counted, so true cost-to-move is at least this and usually more;
//   * it ignores that the feed is volume-weighted over a window, so holding a moved price across
//     >=2 feed rounds costs more than one trade;
//   * order books are spoofable: a wall that is never hit inflates measured depth.
// Every figure carries these caveats; see report notes. [E, method stated per figure]
import { aquariusVenues, classicPoolVenues, combineVenues, type AquariusIndex, type VenueDepth } from "./amm.ts";
import { horizonAssetParams, type ClassicAsset } from "./assets.ts";
import type { Fetcher } from "./http.ts";
import type { SorobanReader } from "./rpc.ts";
import type { MarketDepth } from "./types.ts";

export interface Level {
  /** Quote units per one base unit. */
  price: number;
  /** Base-asset units available at this level (ask side). */
  amount: number;
}

export interface CostToMove {
  /** Quote units a taker spends consuming offers between spot and the target price. */
  cost: number;
  /** Base units consumed on the way. */
  depth: number;
  /** True when the ladder ran out before the target: the rest of the move needs no counterparty. */
  exhausted: boolean;
}

/**
 * Cost to push the executable price UP to `p0 * (1 + movePct)` by consuming asks, cheapest first.
 * Asks at or above the target are not consumed. Pure and deterministic.
 */
export function costToMoveUp(asks: Level[], p0: number, movePct: number): CostToMove {
  const target = p0 * (1 + movePct);
  const sorted = [...asks].sort((a, b) => a.price - b.price);
  let cost = 0;
  let depth = 0;
  for (const lvl of sorted) {
    if (lvl.price >= target) return { cost, depth, exhausted: false };
    cost += lvl.amount * lvl.price;
    depth += lvl.amount;
  }
  // Ran out of asks below the target: the standing book could not even reach the target, so an
  // attacker clears all of it (this `cost`) and then self-crosses the rest at ~0 third-party cost.
  return { cost, depth, exhausted: true };
}

/** Total base-asset depth resting on the ask side up to `maxPriceFactor * p0`. */
export function askDepthUpTo(asks: Level[], p0: number, maxPriceFactor: number): number {
  const cap = p0 * maxPriceFactor;
  return asks.filter((a) => a.price <= cap).reduce((s, a) => s + a.amount, 0);
}

interface HorizonBook {
  asks?: { price: string; amount: string }[];
  bids?: { price: string; amount: string }[];
}

export interface DepthOptions {
  /** When given, Aquarius pools for the pair are read on-chain through `reader`. */
  aquarius?: AquariusIndex;
  reader?: SorobanReader;
  /** Reference price (quote per asset) to use when the SDEX book is empty, e.g. the oracle price. */
  fallbackPrice?: number | null;
}

/**
 * Measure the liquidity behind `asset` priced in `quote` and the cost to push its price up by
 * `movePct` on every modelled venue: the SDEX order book (Horizon), classic AMM pools (Horizon) and
 * Aquarius constant-product pools (on-chain). `quote` is the oracle's base asset (or canonical USDC
 * for a synthetic USD base). Returns `source: "none"` rather than inventing depth.
 */
export async function measureDepth(
  fetcher: Fetcher,
  horizonUrl: string,
  asset: ClassicAsset,
  quote: ClassicAsset,
  movePct: number,
  opts: DepthOptions = {},
): Promise<MarketDepth> {
  const notes: string[] = [];
  if (asset.contract === quote.contract) {
    notes.push("asset is the oracle base asset; priced at 1 by construction, no manipulation surface");
    return { ...emptyDepth(asset.contract, quote.contract, notes), referencePrice: 1 };
  }
  const classic = asset.kind !== "soroban-only" && quote.kind !== "soroban-only";

  // --- SDEX order book ---
  let asks: Level[] = [];
  let sdexMid: number | null = null;
  if (classic) {
    const params = new URLSearchParams({
      ...horizonAssetParams(asset, "selling"),
      ...horizonAssetParams(quote, "buying"),
      limit: "200",
    });
    const book = (await fetcher.getJson(`${horizonUrl}/order_book?${params}`)) as HorizonBook;
    asks = (book.asks ?? []).map((a) => ({ price: Number(a.price), amount: Number(a.amount) }));
    const bids = (book.bids ?? []).map((b) => ({ price: Number(b.price) }));
    const bestAsk = asks[0]?.price ?? null;
    const bestBid = bids[0]?.price ?? null;
    sdexMid = bestAsk !== null && bestBid !== null ? (bestAsk + bestBid) / 2 : (bestAsk ?? bestBid ?? null);
    if (sdexMid === null) notes.push("empty order book: no resting SDEX offers on either side");
  } else {
    notes.push("one leg is a Soroban-only token with no SDEX order book or classic pool");
  }

  const referencePrice = sdexMid ?? opts.fallbackPrice ?? null;
  if (referencePrice === null) return emptyDepth(asset.contract, quote.contract, notes);
  if (sdexMid === null) notes.push("reference price taken from the oracle because the SDEX book is empty");
  const target = referencePrice * (1 + movePct);

  const venues: VenueDepth[] = [];
  let sdexCost: number | null = null;
  if (classic) {
    const up = costToMoveUp(asks, referencePrice, movePct);
    sdexCost = up.cost;
    if (up.exhausted)
      notes.push(`SDEX ask ladder exhausted before +${(movePct * 100).toFixed(0)}%: the standing book cannot reach the target; its share is the cost to clear the whole ask side`);
    venues.push({
      venue: "sdex",
      id: "orderbook",
      poolType: "orderbook",
      modelled: true,
      feeFraction: null,
      reserveAsset: null,
      reserveQuote: null,
      spotPrice: sdexMid,
      costToMoveUp: up.cost,
      depthAsset: up.depth,
      note: "SDEX resting asks consumed cheapest-first up to the target",
    });
    venues.push(...(await classicPoolVenues(fetcher, horizonUrl, asset, quote, target)));
  }
  if (opts.aquarius && opts.reader) venues.push(...(await aquariusVenues(opts.aquarius, opts.reader, asset, quote, target)));

  const c = combineVenues(venues);
  if (c.ammUnmodelled > 0) notes.push(`${c.ammUnmodelled} AMM pool(s) present but not modelled (stable/concentrated/disabled); not counted`);
  notes.push("direct pairs only; excludes unmodelled AMM pools, multi-hop routes and the feed's volume-weighting window; a sum over modelled venues, not a floor on moving a volume-weighted feed");
  const ammCounted = c.ammModelled > 0;
  return {
    asset: asset.contract,
    quote: quote.contract,
    referencePrice,
    askDepthAsset: c.depth,
    bidDepthAsset: 0, // Horizon bid `amount` is in the counter asset; left out to avoid the known denomination trap.
    costToMoveUp: c.cost,
    sdexCostToMoveUp: sdexCost,
    costToMoveDown: null,
    venues,
    method: `sum over venues of quote spent to move each venue's marginal price to ref*(1+${movePct}); SDEX asks cheapest-first, constant-product pools in closed form (fee retained)`,
    source: classic ? (ammCounted ? "sdex+amm" : "horizon-orderbook") : ammCounted ? "amm-only" : "none",
    notes,
  };
}

function emptyDepth(asset: string, quote: string, notes: string[]): MarketDepth {
  return {
    asset,
    quote,
    referencePrice: null,
    askDepthAsset: 0,
    bidDepthAsset: 0,
    costToMoveUp: null,
    sdexCostToMoveUp: null,
    costToMoveDown: null,
    venues: [],
    method: "none",
    source: "none",
    notes,
  };
}
