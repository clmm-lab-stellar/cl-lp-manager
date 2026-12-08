// SPDX-License-Identifier: Apache-2.0
// Shared data shapes. The report.json schema (schemas/report.schema.json) is normative; keep in sync.
import type { VenueDepth } from "./amm.ts";

export interface ReserveSnapshot {
  asset: string;
  index: number;
  decimals: number;
  enabled: boolean;
  cFactor: number;
  lFactor: number;
  util: number;
  maxUtil: number;
  supplyCap: number | null;
  /** Underlying-token units (supplied/borrowed), not USD. */
  supplied: number;
  borrowed: number;
}

export interface PoolSnapshot {
  pool: string;
  version: "v1" | "v2";
  name: string | null;
  wasmHash: string | null;
  oracle: string;
  status: number;
  statusName: string;
  maxPositions: number;
  reserves: ReserveSnapshot[];
}

/** How the pool's oracle resolves a reserve's price, read from the oracle contract itself. */
export interface OracleResolution {
  oracle: string;
  /** Contract kind inferred from the exported function set. */
  kind: "blend-oracle-aggregator" | "reflector-sep40" | "sep40-other" | "unknown";
  wasmHash: string | null;
  baseAsset: string | null;
  decimals: number | null;
  /** Aggregator staleness ceiling (max_age), seconds. */
  maxAgeSeconds: number | null;
  /** Upstream feed cadence (resolution), seconds. */
  resolutionSeconds: number | null;
  /** Number of distinct upstream source oracles. 1 means no cross-source median. */
  sourceCount: number | null;
  /**
   * True when a cross-source median is taken (sourceCount >= 2 and the contract medians them), false
   * when the contract was read and takes none, null when this oracle build is not read by the tool
   * (LRL-024): the answer is then unknown, never "no".
   */
  crossSourceMedian: boolean | null;
  /** Per-reserve deviation bound as configured on the aggregator; null if not applicable. */
  perAsset: Record<string, { maxDevPct: number | null; oracleIndex: number | null }>;
  notes: string[];
}

export interface MarketDepth {
  asset: string;
  quote: string;
  /** Mid/reference price in quote units per asset unit, from the order book. null if unpriceable. */
  referencePrice: number | null;
  /** Order-book depth available on the ask and bid side, asset units, within the probe band. */
  askDepthAsset: number;
  bidDepthAsset: number;
  /**
   * Cost (quote units) to move every modelled venue's marginal price up by the target fraction:
   * SDEX order book + modelled AMM pools (LRL-015). Still a lower bound (see notes).
   */
  costToMoveUp: number | null;
  /** The SDEX order-book share of costToMoveUp (the pre-LRL-015 figure). */
  sdexCostToMoveUp: number | null;
  costToMoveDown: number | null;
  /** Per-venue breakdown; unmodelled venues are listed and never priced. */
  venues: VenueDepth[];
  method: string;
  source: "horizon-orderbook" | "sdex+amm" | "amm-only" | "none";
  notes: string[];
}

export type Flag =
  | "NO_CROSS_SOURCE_MEDIAN"
  | "DEVIATION_UNBOUNDED"
  | "SINGLE_SOURCE"
  | "THIN_ASK_DEPTH"
  | "CHEAP_TO_MOVE"
  | "STALE_WINDOW_WIDE"
  | "ORACLE_NOT_LEGIBLE"
  | "UNPRICEABLE";

export interface ReserveAssessment {
  asset: string;
  /** Asset code read from the token contract's name() ("XLM", "USDC", ...); null if unreadable. */
  symbol: string | null;
  index: number;
  enabled: boolean;
  usableAsCollateral: boolean;
  cFactor: number;
  suppliedUsd: number | null;
  borrowedUsd: number | null;
  /** Value an attacker could borrow against this reserve if it were mispriced (collateral side). */
  borrowableAgainstUsd: number | null;
  priceUsd: number | null;
  depth: MarketDepth | null;
  /** Estimated cost (USD) to push the oracle price up by `movePct`, with method tag. null if unknown. */
  costToManipulateUsd: number | null;
  movePct: number;
  /** borrowableAgainstUsd / costToManipulateUsd when both known; higher = more profitable to attack. */
  manipulabilityRatio: number | null;
  manipulable: boolean;
  flags: Flag[];
  estimates: string[];
}

export interface PoolAssessment {
  pool: string;
  version: "v1" | "v2";
  name: string | null;
  statusName: string;
  /** False when the pool is on ice, frozen or in setup: new borrows are blocked, so exposure is latent. */
  borrowingEnabled: boolean;
  oracle: string;
  oracleResolution: OracleResolution;
  reserves: ReserveAssessment[];
  flaggedReserves: number;
  worstRatio: number | null;
}

export interface Report {
  schema: string;
  generatedAt: string;
  network: "public";
  mode: string;
  asOfLedger: number | null;
  params: {
    movePct: number;
    thinAskDepthUsd: number;
    cheapToMoveMaxUsd: number;
    wideStaleSeconds: number;
  };
  factories: string[];
  poolCount: number;
  pools: PoolAssessment[];
  warnings: string[];
}
