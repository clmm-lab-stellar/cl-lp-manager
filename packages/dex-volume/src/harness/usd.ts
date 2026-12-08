// SPDX-License-Identifier: Apache-2.0
// Local USD valuation of a Balances object. Upstream DefiLlama prices tokens server-side (coins API); this
// harness has no access to that, so it prices the three core assets from on-chain SDEX data only:
//   USDC = 1 (Circle USDC, allowlisted peg), XLM and EURC = window VWAP vs USDC from Horizon /trade_aggregations.
// Any other token is reported as unpriced. This is a measurement aid, not DefiLlama's number.
import { CORE, EURC_ISSUER, USDC_ISSUER } from "../stellar/assets.ts";
import { tradeAggregations } from "../stellar/horizon.ts";
import type { Balances, HarnessContext } from "./types.ts";

export interface Prices {
  [contractId: string]: number;
}

const USDC = { type: "credit_alphanum4", code: "USDC", issuer: USDC_ISSUER };
const EURC = { type: "credit_alphanum4", code: "EURC", issuer: EURC_ISSUER };

function resolutionFor(start: number, end: number): number {
  return start % 3600 === 0 && end % 3600 === 0 ? 3_600_000 : 60_000;
}

export async function vwapVsUsdc(ctx: HarnessContext, base: { type: string; code?: string; issuer?: string }, start: number, end: number): Promise<number> {
  const rows = await tradeAggregations(ctx.http, ctx.horizonUrl, base, USDC, start, end, resolutionFor(start, end));
  let b = 0;
  let c = 0;
  for (const r of rows) {
    b += Number(r.base_volume);
    c += Number(r.counter_volume);
  }
  if (b === 0) throw new Error(`no ${base.code ?? "XLM"}/USDC trades in window; cannot price`);
  return c / b;
}

export async function corePrices(ctx: HarnessContext, start: number, end: number): Promise<Prices> {
  return {
    [CORE.USDC]: 1,
    [CORE.XLM]: await vwapVsUsdc(ctx, { type: "native" }, start, end),
    [CORE.EURC]: await vwapVsUsdc(ctx, EURC, start, end),
  };
}

export interface UsdValuation {
  usd: number;
  byToken: Record<string, { amount: string; price: number; usd: number }>;
  unpriced: Record<string, string>;
}

export function valueUsd(b: Balances, prices: Prices, decimals = 7): UsdValuation {
  const out: UsdValuation = { usd: b.usdValue(), byToken: {}, unpriced: {} };
  for (const [token, amount] of b.entries()) {
    const p = prices[token];
    if (p === undefined) {
      out.unpriced[token] = amount.toString();
      continue;
    }
    const units = Number(amount) / 10 ** decimals;
    out.byToken[token] = { amount: amount.toString(), price: p, usd: units * p };
    out.usd += units * p;
  }
  return out;
}
