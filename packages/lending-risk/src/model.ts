// SPDX-License-Identifier: Apache-2.0
// The manipulability decision, as a pure function. Both the live scanner and the historical backtest
// call this, so the rule that flags a reserve is defined in exactly one place.
import { deviationArmed } from "./oracle.ts";
import type { Flag, MarketDepth, OracleResolution } from "./types.ts";

export interface ClassifyInput {
  assetContract: string;
  enabled: boolean;
  cFactor: number;
  priceUsd: number | null;
  oracle: OracleResolution;
  /** Order-book depth for this reserve, or null when not measured (no classic form / no price). */
  depth: MarketDepth | null;
  /** USD value borrowable out of the pool's OTHER reserves if this collateral were mispriced. */
  poolBorrowableOtherUsd: number;
  params: {
    movePct: number;
    thinAskDepthUsd: number;
    cheapToMoveMaxUsd: number;
    wideStaleSeconds: number;
  };
}

export interface ClassifyResult {
  flags: Flag[];
  usableAsCollateral: boolean;
  costToManipulateUsd: number | null;
  borrowableAgainstUsd: number;
  manipulabilityRatio: number | null;
  manipulable: boolean;
}

export function classify(input: ClassifyInput): ClassifyResult {
  const { oracle, depth, priceUsd, params } = input;
  const flags: Flag[] = [];
  const usableAsCollateral = input.enabled && input.cFactor > 0;

  // --- Oracle-configuration flags (independent of DEX depth) ---
  // Conservative: a median we cannot confirm (null = oracle build not read) counts as absent for the
  // flag rule, and is shown as "assumed, not read" rather than as a finding (see web FLAG_TEXT).
  if (oracle.crossSourceMedian !== true) flags.push("NO_CROSS_SOURCE_MEDIAN");
  if (oracle.sourceCount === 1) flags.push("SINGLE_SOURCE");
  if (oracle.kind === "unknown" || oracle.kind === "sep40-other") flags.push("ORACLE_NOT_LEGIBLE");
  if (oracle.maxAgeSeconds !== null && oracle.maxAgeSeconds > params.wideStaleSeconds) flags.push("STALE_WINDOW_WIDE");
  if (oracle.kind === "blend-oracle-aggregator") {
    const dev = oracle.perAsset[input.assetContract]?.maxDevPct ?? null;
    if (!deviationArmed(dev)) flags.push("DEVIATION_UNBOUNDED");
  }

  // --- Liquidity flags (need a price and an SDEX book) ---
  let costToManipulateUsd: number | null = null;
  if (priceUsd === null) {
    flags.push("UNPRICEABLE");
  } else if (depth && depth.source !== "none") {
    costToManipulateUsd = depth.costToMoveUp;
    const askDepthUsd = depth.askDepthAsset * priceUsd;
    if (askDepthUsd < params.thinAskDepthUsd) flags.push("THIN_ASK_DEPTH");
    if (costToManipulateUsd !== null && costToManipulateUsd < params.cheapToMoveMaxUsd) flags.push("CHEAP_TO_MOVE");
  } else if (depth && depth.source === "none" && depth.referencePrice === null) {
    flags.push("UNPRICEABLE");
  }

  const borrowableAgainstUsd = usableAsCollateral ? input.poolBorrowableOtherUsd : 0;
  const manipulabilityRatio =
    costToManipulateUsd !== null && costToManipulateUsd > 0 && borrowableAgainstUsd > 0
      ? borrowableAgainstUsd / costToManipulateUsd
      : null;

  // A reserve is flagged manipulable when it is usable collateral, there is value to borrow against
  // it, its price is cheap or thin to move, AND the oracle lacks a bound that would stop the move.
  const manipulable =
    usableAsCollateral &&
    borrowableAgainstUsd > 0 &&
    (flags.includes("CHEAP_TO_MOVE") || flags.includes("THIN_ASK_DEPTH")) &&
    (flags.includes("DEVIATION_UNBOUNDED") || flags.includes("NO_CROSS_SOURCE_MEDIAN"));

  return { flags, usableAsCollateral, costToManipulateUsd, borrowableAgainstUsd, manipulabilityRatio, manipulable };
}
