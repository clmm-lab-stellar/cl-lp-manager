// SPDX-License-Identifier: Apache-2.0
// Shared logic for the two classic-protocol venues: SDEX order book (trade_type=orderbook) and the
// protocol-level constant-product liquidity pools (trade_type=liquidity_pool, CAP-38).
import { pickCoreLeg, sacId } from "../stellar/assets.ts";
import { amountToStroops, ledgerRangeForWindow, tradesInRange, type HorizonTrade } from "../stellar/horizon.ts";
import type { Balances, FetchOptions, FetchResult, HarnessContext } from "../harness/types.ts";

export interface Leg {
  token: string;
  amount: bigint;
}

export function tradeLegs(t: HorizonTrade): [Leg, Leg] {
  return [
    { token: sacId({ type: t.base_asset_type, code: t.base_asset_code, issuer: t.base_asset_issuer }), amount: amountToStroops(t.base_amount) },
    { token: sacId({ type: t.counter_asset_type, code: t.counter_asset_code, issuer: t.counter_asset_issuer }), amount: amountToStroops(t.counter_amount) },
  ];
}

/**
 * True when the issuer of either traded asset is a party to the trade. That is issuance or redemption routed
 * through the order book (for example the USDC issuer account trading USDC 1:1 against USDCAllow, an asset issued by another account,
 * $3.26M of the $3.29M measured in the 2026-11-02 12:00 UTC hour), not user trading, so it is not volume
 * (upstream rule: "A protocol's OWN actions (mint/redeem ...) are never volume").
 */
export function isIssuerTrade(t: HorizonTrade): boolean {
  const issuers = [t.base_asset_issuer, t.counter_asset_issuer].filter((x): x is string => !!x);
  return [t.base_account, t.counter_account].some((acc) => !!acc && issuers.includes(acc));
}

export type TradeOutcome = "counted" | "noCoreAsset" | "issuer";

/**
 * One side per trade (DefiLlama "addOneToken" rule): the core-asset leg (USDC > EURC > XLM).
 * Trades with no core asset on either side, and issuer trades, are not counted; both are reported in diagnostics.
 */
export function addTrade(balances: Balances, t: HorizonTrade): TradeOutcome {
  if (isIssuerTrade(t)) return "issuer";
  const [a, b] = tradeLegs(t);
  const leg = pickCoreLeg(a, b);
  if (!leg) return "noCoreAsset";
  balances.add(leg.token, leg.amount);
  return "counted";
}

export async function classicVolume(options: FetchOptions, ctx: HarnessContext, tradeType: "orderbook" | "liquidity_pool"): Promise<FetchResult> {
  const range = await ledgerRangeForWindow(ctx.http, ctx.horizonUrl, options.startTimestamp, options.endTimestamp);
  const dailyVolume = options.createBalances();
  const stats = { pages: 0 };
  const n: Record<TradeOutcome, number> = { counted: 0, noCoreAsset: 0, issuer: 0 };
  const issuerVolume = options.createBalances();
  let trades = 0;
  for await (const t of tradesInRange(ctx.http, ctx.horizonUrl, range, tradeType, stats)) {
    if (t.trade_type !== tradeType) throw new Error(`Horizon returned ${t.trade_type} for trade_type=${tradeType}`);
    trades++;
    const outcome = addTrade(dailyVolume, t);
    n[outcome]++;
    if (outcome === "issuer") {
      const [a, b] = tradeLegs(t);
      const leg = pickCoreLeg(a, b);
      if (leg) issuerVolume.add(leg.token, leg.amount);
    }
  }
  const excluded = issuerVolume.getBalances();
  return {
    dailyVolume,
    diagnostics: {
      fromLedger: range.fromLedger,
      toLedger: range.toLedger,
      pages: stats.pages,
      trades,
      tradesCounted: n.counted,
      tradesNoCoreAsset: n.noCoreAsset,
      tradesIssuerExcluded: n.issuer,
      issuerExcludedCoreLeg: Object.entries(excluded).map(([k, v]) => `${k.slice(8, 12)}..=${v}`).join(" ") || "none",
    },
  };
}
