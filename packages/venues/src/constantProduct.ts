// SPDX-License-Identifier: Apache-2.0
// Constant-product AMM maths (classic CAP-38 pools and Aquarius constant-product pools). Moved unchanged
// from packages/lending-risk/src/amm.ts (LRL-015) in LLR-006; lending-risk re-exports it from there.
// Reference values in lending-risk/test/amm.test.ts were computed independently (Python, closed form), and
// the recorded cross-check against an Aquarius pool's own `estimate_swap` stays in lending-risk.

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
