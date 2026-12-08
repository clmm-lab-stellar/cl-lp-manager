// SPDX-License-Identifier: Apache-2.0
// The scanner: read every pool, resolve its oracle and the liquidity behind each reserve's feed, and
// compute a per-reserve manipulability flag (cost-to-move the price vs value borrowable against it).
import { AquariusIndex } from "./amm.ts";
import { resolveAsset, type ClassicAsset } from "./assets.ts";
import { borrowingEnabled, readPool } from "./blend.ts";
import { KNOWN_FACTORIES } from "./discover.ts";
import type { Fetcher } from "./http.ts";
import { measureDepth } from "./liquidity.ts";
import { classify } from "./model.ts";
import { resolveOracle } from "./oracle.ts";
import { sep40Stellar, type SorobanReader } from "./rpc.ts";
import type {
  OracleResolution,
  PoolAssessment,
  PoolSnapshot,
  Report,
  ReserveAssessment,
  ReserveSnapshot,
} from "./types.ts";

export interface ScanParams {
  movePct: number;
  thinAskDepthUsd: number;
  cheapToMoveMaxUsd: number;
  wideStaleSeconds: number;
  horizonUrl: string;
  /** Explicit pool list; when omitted, discovered from the known factories. */
  pools?: string[];
  maxFactoryPages?: number;
  /** Count AMM depth (classic pools + Aquarius constant-product) behind each feed. Default true (LRL-015). */
  amm?: boolean;
}

export const DEFAULT_PARAMS: ScanParams = {
  movePct: 0.5,
  thinAskDepthUsd: 25_000,
  cheapToMoveMaxUsd: 1_000,
  wideStaleSeconds: 600,
  horizonUrl: "https://horizon.stellar.org",
  maxFactoryPages: 10,
  amm: true,
};

export const SCHEMA_ID = "https://sik/lending-risk-lab/report/v0";

// When an oracle's base is a synthetic `Other("USD")` unit (Blend Fixed/v2.1 oracles), it has no
// Stellar contract, so SDEX depth is measured against the canonical Circle USDC asset instead, which
// Reflector's USD tracks closely. Clearly noted on every reserve where it is used.
export const CANONICAL_USDC = "CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75";

/** Price a reserve asset in the oracle's base units via the pool's own oracle.lastprice. */
async function priceUsd(r: SorobanReader, oracle: string, asset: string, decimals: number | null): Promise<number | null> {
  const res = (await r.tryCall(oracle, "lastprice", [sep40Stellar(asset)])) as { price?: bigint } | undefined;
  if (!res || res.price === undefined || decimals === null) return null;
  return Number(res.price) / 10 ** decimals;
}

async function assessReserve(
  fetcher: Fetcher,
  r: SorobanReader,
  reserve: ReserveSnapshot,
  oracle: OracleResolution,
  quote: ClassicAsset | null,
  poolBorrowableOtherUsd: number,
  params: ScanParams,
  aquarius: AquariusIndex | null,
): Promise<ReserveAssessment> {
  const estimates: string[] = [];
  const asset = await resolveAsset(r, reserve.asset);
  const price = await priceUsd(r, oracle.oracle, reserve.asset, oracle.decimals);
  const suppliedUsd = price === null ? null : reserve.supplied * price;
  const borrowedUsd = price === null ? null : reserve.borrowed * price;

  let depth = null;
  if (quote && price !== null) {
    const d = await measureDepth(fetcher, params.horizonUrl, asset, quote, params.movePct, {
      aquarius: aquarius ?? undefined,
      reader: r,
      fallbackPrice: price,
    });
    depth = d;
    if (d.source !== "none") {
      const share = (v: string) =>
        d.venues.filter((x) => x.venue === v && x.modelled).reduce((s, x) => s + (x.costToMoveUp ?? 0), 0);
      const unmodelled = d.venues.filter((x) => !x.modelled).length;
      estimates.push(
        `cost-to-move +${(params.movePct * 100).toFixed(0)}% ≈ $${fmt(d.costToMoveUp)} [E, lower bound: SDEX $${fmt(share("sdex"))} + classic AMM $${fmt(share("classic-amm"))} + Aquarius CP $${fmt(share("aquarius"))}${unmodelled ? `; ${unmodelled} unmodelled pool(s) not counted` : ""}]`,
      );
      estimates.push(`ask depth within band ≈ $${fmt(d.askDepthAsset * price)} [E, SDEX + modelled AMM pools]`);
    }
  }
  if (oracle.kind === "blend-oracle-aggregator") {
    const dev = oracle.perAsset[reserve.asset]?.maxDevPct ?? null;
    estimates.push(`aggregator max_dev for this asset: ${dev === null ? "unset" : dev} (deviation check disabled unless 0<max_dev<100)`);
  }

  const c = classify({
    assetContract: reserve.asset,
    enabled: reserve.enabled,
    cFactor: reserve.cFactor,
    priceUsd: price,
    oracle,
    depth,
    poolBorrowableOtherUsd,
    params,
  });

  return {
    asset: reserve.asset,
    symbol: asset.code,
    index: reserve.index,
    enabled: reserve.enabled,
    usableAsCollateral: c.usableAsCollateral,
    cFactor: reserve.cFactor,
    suppliedUsd,
    borrowedUsd,
    borrowableAgainstUsd: c.borrowableAgainstUsd,
    priceUsd: price,
    depth,
    costToManipulateUsd: c.costToManipulateUsd,
    movePct: params.movePct,
    manipulabilityRatio: c.manipulabilityRatio,
    manipulable: c.manipulable,
    flags: c.flags,
    estimates,
  };
}

export async function assessPool(
  fetcher: Fetcher,
  r: SorobanReader,
  snapshot: PoolSnapshot,
  params: ScanParams,
  aquarius: AquariusIndex | null = null,
): Promise<PoolAssessment> {
  const oracle = await resolveOracle(r, snapshot.oracle);
  // Depth quote: the oracle's base asset if it is a Stellar asset, else canonical USDC (noted).
  const quoteContract = oracle.baseAsset ?? CANONICAL_USDC;
  const quote = await resolveAsset(r, quoteContract);
  if (!oracle.baseAsset) oracle.notes.push(`oracle base is a synthetic USD unit; SDEX depth measured against canonical USDC ${CANONICAL_USDC.slice(0, 6)}…`);

  // Price every reserve once to compute the pool's free (lootable) liquidity.
  const prices = new Map<string, number | null>();
  const freeUsd = new Map<string, number>();
  for (const res of snapshot.reserves) {
    const p = await priceUsd(r, oracle.oracle, res.asset, oracle.decimals);
    prices.set(res.asset, p);
    freeUsd.set(res.asset, p === null ? 0 : Math.max(0, (res.supplied - res.borrowed) * p));
  }
  const totalFree = [...freeUsd.values()].reduce((a, b) => a + b, 0);

  const reserves: ReserveAssessment[] = [];
  for (const res of snapshot.reserves) {
    const otherFree = totalFree - (freeUsd.get(res.asset) ?? 0);
    reserves.push(await assessReserve(fetcher, r, res, oracle, quote, otherFree, params, aquarius));
  }

  const ratios = reserves.map((x) => x.manipulabilityRatio).filter((x): x is number => x !== null);
  return {
    pool: snapshot.pool,
    version: snapshot.version,
    name: snapshot.name,
    statusName: snapshot.statusName,
    borrowingEnabled: borrowingEnabled(snapshot.status),
    oracle: snapshot.oracle,
    oracleResolution: oracle,
    reserves,
    flaggedReserves: reserves.filter((x) => x.manipulable).length,
    worstRatio: ratios.length ? Math.max(...ratios) : null,
  };
}

export async function scan(
  fetcher: Fetcher,
  r: SorobanReader,
  params: ScanParams,
  discover: (f: Fetcher, factories: typeof KNOWN_FACTORIES, maxPages: number) => Promise<{ pool: string }[]>,
): Promise<Report> {
  const warnings: string[] = [];
  let poolIds = params.pools;
  if (!poolIds) {
    const discovered = await discover(fetcher, KNOWN_FACTORIES, params.maxFactoryPages ?? 10);
    poolIds = [...new Set(discovered.map((d) => d.pool))];
  }
  const pools: PoolAssessment[] = [];
  const aquarius = params.amm === false ? null : new AquariusIndex(fetcher);
  for (const pool of poolIds) {
    try {
      const spec = await r.functions(pool);
      if (!spec) {
        warnings.push(`${pool}: no wasm (not a contract or archived); skipped`);
        continue;
      }
      const snapshot = await readPool(r, pool, spec.functions);
      pools.push(await assessPool(fetcher, r, snapshot, params, aquarius));
    } catch (e) {
      warnings.push(`${pool}: ${(e as Error).message}`);
    }
  }
  return {
    schema: SCHEMA_ID,
    generatedAt: new Date().toISOString(),
    network: "public",
    mode: fetcher.mode,
    asOfLedger: r.latestLedger || null,
    params: {
      movePct: params.movePct,
      thinAskDepthUsd: params.thinAskDepthUsd,
      cheapToMoveMaxUsd: params.cheapToMoveMaxUsd,
      wideStaleSeconds: params.wideStaleSeconds,
    },
    factories: KNOWN_FACTORIES.map((f) => f.id),
    poolCount: pools.length,
    pools,
    warnings,
  };
}

function fmt(n: number | null): string {
  if (n === null) return "?";
  return n >= 1000 ? Math.round(n).toLocaleString("en-US") : n.toFixed(2);
}
