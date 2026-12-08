// SPDX-License-Identifier: Apache-2.0
// The 2026-02-22 YieldBlox backtest, as one pure function shared by the test suite and `pnpm demo:data`
// so the dashboard shows exactly the computation the tests assert (LRL-021).
//
// The only cited fact about the order book is Rekt's "fewer than 5 USTRY of ask depth near the real
// price". No ask ladder is invented: the model takes 5 USTRY as an UPPER BOUND on the depth that stood
// between the reference price and the +move target, and prices all of it at the target price. That makes
// the cost an upper bound too, and the verdict conservative in the right direction: THIN_ASK_DEPTH and
// CHEAP_TO_MOVE can only fire more strongly on the true (smaller) numbers.
import { classify, type ClassifyResult } from "./model.ts";
import type { MarketDepth, OracleResolution } from "./types.ts";

export interface BacktestFixture {
  oracle: OracleResolution;
  ustryReserve: { asset: string; enabled: boolean; cFactor: number };
  ustryBook: { referencePrice: number; askDepthBoundAsset: number };
  poolBorrowableOtherUsd: number;
  expected: { flags: string[]; manipulable: boolean };
}

export interface BacktestParams {
  movePct: number;
  thinAskDepthUsd: number;
  cheapToMoveMaxUsd: number;
  wideStaleSeconds: number;
}

export interface BacktestResult {
  depth: MarketDepth;
  /** Upper bound on the quote spent to push the reference price up by movePct, USD. */
  costUpperBoundUsd: number;
  /** Price the move is measured to, quote units per asset. */
  targetPrice: number;
  /** Lower bound on borrowed value / cost (borrowed value over the cost upper bound). */
  ratioLowerBound: number;
  hardenedOracle: OracleResolution;
  incident: ClassifyResult;
  counterfactual: ClassifyResult;
}

export function runBacktest(fx: BacktestFixture, params: BacktestParams): BacktestResult {
  const p0 = fx.ustryBook.referencePrice;
  const targetPrice = p0 * (1 + params.movePct);
  const costUpperBoundUsd = fx.ustryBook.askDepthBoundAsset * targetPrice;
  const depth: MarketDepth = {
    asset: fx.ustryReserve.asset,
    quote: fx.oracle.baseAsset ?? "",
    referencePrice: p0,
    askDepthAsset: fx.ustryBook.askDepthBoundAsset,
    bidDepthAsset: 0,
    costToMoveUp: costUpperBoundUsd,
    // SDEX only: Horizon serves no historical AMM reserves at the incident ledger (MVP-PLAN 5).
    sdexCostToMoveUp: costUpperBoundUsd,
    costToMoveDown: null,
    venues: [],
    method: "backtest: upper bound from the reported <5 USTRY ask depth, all priced at the target",
    source: "horizon-orderbook",
    notes: [],
  };
  const common = {
    assetContract: fx.ustryReserve.asset,
    cFactor: fx.ustryReserve.cFactor,
    priceUsd: p0,
    depth,
    poolBorrowableOtherUsd: fx.poolBorrowableOtherUsd,
    params,
  };
  const incident = classify({ ...common, enabled: fx.ustryReserve.enabled, oracle: fx.oracle });
  const hardenedOracle: OracleResolution = {
    ...fx.oracle,
    sourceCount: 3,
    crossSourceMedian: true,
    perAsset: { [fx.ustryReserve.asset]: { maxDevPct: 10, oracleIndex: 0 } },
  };
  const counterfactual = classify({ ...common, enabled: true, oracle: hardenedOracle });
  return {
    depth,
    costUpperBoundUsd,
    targetPrice,
    ratioLowerBound: fx.poolBorrowableOtherUsd / costUpperBoundUsd,
    hardenedOracle,
    incident,
    counterfactual,
  };
}
