// SPDX-License-Identifier: Apache-2.0
// AMM depth behind a feed (LRL-015). The live Reflector feed weighs SDEX trades AND AMM reserves, so
// an attacker has to move every arbitrage-linked venue, not only the order book. This module reads
// two AMM venues read-only and prices the move on each:
//   * classic (CAP-38) liquidity pools, from Horizon `/liquidity_pools?reserves=A,B`;
//   * Aquarius constant-product pools, discovered from the Aquarius public pool list and then
//     re-read ON-CHAIN by simulation (`get_tokens`, `get_reserves`, `get_fee_fraction`, `pool_type`).
// Aquarius stable-swap and concentrated pools are reported as present but NOT modelled (LRL-022);
// they never add cost, so the combined figure stays a lower bound.
//
// Combined cost model [E]: arbitrage keeps venues in line, so pushing the feed to p0*(1+m) means
// pushing every linked venue there. The cost is the sum, over venues, of the quote spent to move that
// venue's marginal price to the target. Only DIRECT pairs against the quote asset are counted.
import type { ClassicAsset } from "./assets.ts";
import type { Fetcher } from "./http.ts";
import type { SorobanReader } from "./rpc.ts";

export interface VenueDepth {
  venue: "sdex" | "classic-amm" | "aquarius";
  /** "orderbook" for the SDEX, else the pool id (hex for classic pools, C... for Aquarius). */
  id: string;
  poolType: "orderbook" | "constant_product" | "stable" | "concentrated" | "unknown";
  /** True when this venue's cost-to-move is computed and counted in the total. */
  modelled: boolean;
  feeFraction: number | null;
  /** Pool reserves in whole units of the reserve asset and of the quote asset. */
  reserveAsset: number | null;
  reserveQuote: number | null;
  /** Venue spot price, quote units per asset unit. */
  spotPrice: number | null;
  /** Quote units spent to move this venue's marginal price to the target. */
  costToMoveUp: number | null;
  /** Asset units bought on the way. */
  depthAsset: number | null;
  note: string;
}

export interface CpMove {
  /** Gross quote input (fee included). */
  cost: number;
  /** Asset units taken out of the pool. */
  depth: number;
  /** Pool spot price after the trade (reserve ratio). */
  priceAfter: number;
}

/**
 * Quote needed to push a constant-product pool's spot price (reserveQuote/reserveAsset) up to
 * `target`. The fee is assumed to stay in the pool, which reaches the target with slightly LESS input
 * than if it were removed, so this is the smaller (lower-bound) of the two conventions.
 * With u = y + n (n = input after fee), the post-trade spot price is (y + n/(1-f)) * u / k; setting it
 * to the target gives u^2 - y f u - target k (1-f) = 0.
 */
export function cpCostToMoveUp(reserveAsset: number, reserveQuote: number, feeFraction: number, target: number): CpMove {
  const x = reserveAsset;
  const y = reserveQuote;
  if (!(x > 0) || !(y > 0)) return { cost: 0, depth: 0, priceAfter: 0 };
  if (y / x >= target) return { cost: 0, depth: 0, priceAfter: y / x };
  const k = x * y;
  const f = feeFraction;
  const u = (y * f + Math.sqrt((y * f) ** 2 + 4 * target * k * (1 - f))) / 2;
  const cost = (u - y) / (1 - f);
  const xAfter = k / u;
  return { cost, depth: x - xAfter, priceAfter: (y + cost) / xAfter };
}

/** Constant-product output for a gross input `amountIn` (Uniswap-V2 form, fee taken on input). */
export function cpSwapOut(reserveOut: number, reserveIn: number, feeFraction: number, amountIn: number): number {
  const a = amountIn * (1 - feeFraction);
  return (reserveOut * a) / (reserveIn + a);
}

/** Sum the modelled venues. Unmodelled venues are counted, never priced. */
export function combineVenues(venues: VenueDepth[]): { cost: number; depth: number; ammModelled: number; ammUnmodelled: number } {
  let cost = 0;
  let depth = 0;
  let ammModelled = 0;
  let ammUnmodelled = 0;
  for (const v of venues) {
    if (v.venue !== "sdex") {
      if (v.modelled) ammModelled++;
      else ammUnmodelled++;
    }
    if (!v.modelled) continue;
    cost += v.costToMoveUp ?? 0;
    depth += v.depthAsset ?? 0;
  }
  return { cost, depth, ammModelled, ammUnmodelled };
}

/** Horizon's string form of a classic asset: "native" or "CODE:ISSUER". */
export function horizonAssetString(a: ClassicAsset): string | null {
  if (a.kind === "native") return "native";
  if (a.kind === "credit" && a.code && a.issuer) return `${a.code}:${a.issuer}`;
  return null;
}

interface HorizonPools {
  _embedded?: {
    records?: { id: string; fee_bp: number; type: string; reserves: { asset: string; amount: string }[] }[];
  };
}

/** Classic (CAP-38) constant-product pools for the direct asset/quote pair. */
export async function classicPoolVenues(
  fetcher: Fetcher,
  horizonUrl: string,
  asset: ClassicAsset,
  quote: ClassicAsset,
  target: number,
): Promise<VenueDepth[]> {
  const a = horizonAssetString(asset);
  const q = horizonAssetString(quote);
  if (!a || !q) return [];
  const url = `${horizonUrl}/liquidity_pools?${new URLSearchParams({ reserves: `${a},${q}`, limit: "20" })}`;
  const body = (await fetcher.getJson(url)) as HorizonPools;
  const out: VenueDepth[] = [];
  for (const p of body._embedded?.records ?? []) {
    const ra = p.reserves.find((r) => r.asset === a);
    const rq = p.reserves.find((r) => r.asset === q);
    if (!ra || !rq || p.reserves.length !== 2) continue;
    const x = Number(ra.amount);
    const y = Number(rq.amount);
    const fee = p.fee_bp / 10_000;
    const isCp = p.type === "constant_product";
    const m = isCp ? cpCostToMoveUp(x, y, fee, target) : null;
    out.push({
      venue: "classic-amm",
      id: p.id,
      poolType: isCp ? "constant_product" : "unknown",
      modelled: isCp,
      feeFraction: fee,
      reserveAsset: x,
      reserveQuote: y,
      spotPrice: x > 0 ? y / x : null,
      costToMoveUp: m ? m.cost : null,
      depthAsset: m ? m.depth : null,
      note: isCp
        ? x > 0 && y > 0
          ? "classic constant-product pool (Horizon), fee retained in pool"
          : "classic pool is empty"
        : `classic pool type ${p.type} not modelled`,
    });
  }
  return out;
}

export const AQUA_API = "https://amm-api.aqua.network";

interface AquaListItem {
  address: string;
  tokens_addresses: string[];
  pool_type: string;
  swap_killed?: boolean;
}

/**
 * Aquarius pool list, loaded once per scan from the public API (discovery only; every figure used is
 * re-read on-chain). Follows `next` up to `maxPages` pages of 100.
 */
export class AquariusIndex {
  private readonly fetcher: Fetcher;
  private readonly maxPages: number;
  private loaded: Promise<AquaListItem[]> | null = null;

  constructor(fetcher: Fetcher, maxPages = 10) {
    this.fetcher = fetcher;
    this.maxPages = maxPages;
  }

  private async load(): Promise<AquaListItem[]> {
    const all: AquaListItem[] = [];
    for (let page = 1; page <= this.maxPages; page++) {
      const body = (await this.fetcher.getJson(`${AQUA_API}/pools/?size=100&page=${page}`)) as {
        items?: AquaListItem[];
        next?: string | null;
      };
      all.push(...(body.items ?? []));
      if (!body.next) break;
    }
    return all;
  }

  async poolsWith(a: string, b: string): Promise<AquaListItem[]> {
    this.loaded ??= this.load();
    const all = await this.loaded;
    return all.filter((p) => p.tokens_addresses.includes(a) && p.tokens_addresses.includes(b));
  }
}

/** Aquarius pools holding both the reserve asset and the quote asset, read on-chain. */
export async function aquariusVenues(
  index: AquariusIndex,
  r: SorobanReader,
  asset: ClassicAsset,
  quote: ClassicAsset,
  target: number,
): Promise<VenueDepth[]> {
  const out: VenueDepth[] = [];
  for (const p of await index.poolsWith(asset.contract, quote.contract)) {
    const tokens = (await r.tryCall(p.address, "get_tokens")) as string[] | undefined;
    const reserves = (await r.tryCall(p.address, "get_reserves")) as bigint[] | undefined;
    const poolType = String((await r.tryCall(p.address, "pool_type")) ?? p.pool_type);
    const feeBps = (await r.tryCall(p.address, "get_fee_fraction")) as number | undefined;
    const ia = tokens?.indexOf(asset.contract) ?? -1;
    const iq = tokens?.indexOf(quote.contract) ?? -1;
    const x = ia >= 0 && reserves?.[ia] !== undefined ? Number(reserves[ia]) / 10 ** asset.decimals : null;
    const y = iq >= 0 && reserves?.[iq] !== undefined ? Number(reserves[iq]) / 10 ** quote.decimals : null;
    const fee = typeof feeBps === "number" ? feeBps / 10_000 : null;
    const base = {
      venue: "aquarius" as const,
      id: p.address,
      feeFraction: fee,
      reserveAsset: x,
      reserveQuote: y,
      spotPrice: x !== null && y !== null && x > 0 ? y / x : null,
    };
    if (p.swap_killed) {
      out.push({ ...base, poolType: kindOf(poolType), modelled: false, costToMoveUp: null, depthAsset: null, note: "swaps disabled on this pool" });
      continue;
    }
    if (poolType === "constant_product" && tokens?.length === 2 && x !== null && y !== null && fee !== null) {
      const m = cpCostToMoveUp(x, y, fee, target);
      out.push({
        ...base,
        poolType: "constant_product",
        modelled: true,
        costToMoveUp: m.cost,
        depthAsset: m.depth,
        note: x > 0 && y > 0 ? "Aquarius constant-product pool, reserves read on-chain" : "Aquarius pool is empty",
      });
      continue;
    }
    out.push({
      ...base,
      poolType: kindOf(poolType),
      modelled: false,
      costToMoveUp: null,
      depthAsset: null,
      note: `Aquarius ${poolType} pool: present, cost not modelled (LRL-022); not counted, so the total stays a lower bound`,
    });
  }
  return out;
}

function kindOf(t: string): VenueDepth["poolType"] {
  return t === "constant_product" || t === "stable" || t === "concentrated" ? t : "unknown";
}
