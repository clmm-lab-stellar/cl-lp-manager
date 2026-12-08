<!-- SPDX-License-Identifier: Apache-2.0 -->
# Risk method

**Version 0.1.0 (2026-12-08). Status: transcription, waiting for the user's approval.** This version describes exactly what the code does today (`packages/lending-risk/src/model.ts::classify`, `src/scan.ts::DEFAULT_PARAMS`, `src/oracle.ts::deviationArmed`, `src/liquidity.ts`, `src/amm.ts`). It changes no behaviour. Any later change to a flag, threshold or venue rule is a new version with a `METHOD-CHANGELOG.md` entry, a golden-suite re-run and the user's approval (ENGINEERING RK-11).

Every cost figure is an estimate `[E]` of the cost to move every **modelled** venue by the move size. It is not a floor or a ceiling on manipulating an oracle: venues the feed reads but we do not model (today: Aquarius concentrated and stable pools, Sushi, Phoenix) are not counted, so the real cost can be higher; venues we model may not all feed the oracle, so it can also be lower.

## 1. Parameters

| Name | Value | Meaning |
|---|---|---|
| `movePct` | 0.5 | Move size: push the price up by 50% from the reference price. |
| `thinAskDepthUsd` | 25,000 | Ask depth (in USD) inside the move band below which the market is "thin". |
| `cheapToMoveMaxUsd` | 1,000 | Cost to move below which the price is "cheap to move". |
| `wideStaleSeconds` | 600 | Oracle staleness window above which it is "wide". |
| `amm` | true | Count classic AMM and Aquarius constant-product pools in depth (LRL-015). |

## 2. Inputs per reserve

- `enabled`, `cFactor`: from the pool's reserve config. A reserve is **usable as collateral** when `enabled` and `cFactor > 0`.
- `priceUsd`: the oracle's price, or `null` when it cannot be read.
- The oracle resolution (`src/oracle.ts`): kind, source count, `crossSourceMedian` (true, false, or `null` when the oracle build was not read), `maxAgeSeconds`, and for Blend's oracle aggregator a per-asset `maxDevPct`.
- Depth (`src/liquidity.ts`, `src/amm.ts`): asks on the SDEX book (Horizon) plus modelled AMM pools; `costToMoveUp` is the USD cost to consume asks, cheapest first, until the executable price reaches `reference × (1 + movePct)`; `askDepthAsset` is the asset amount within the band.
- `poolBorrowableOtherUsd`: the USD value that could be borrowed from the pool's **other** reserves if this collateral were mispriced.
- Oracles whose base is a synthetic USD unit are measured against canonical Circle USDC (`CANONICAL_USDC`), noted on the reserve.

## 3. Flags

Oracle setup (no depth needed):

| Flag | Fires when |
|---|---|
| `NO_CROSS_SOURCE_MEDIAN` | `crossSourceMedian !== true`. A median we could not confirm (`null`, build not read) counts as absent, and is shown as "assumed, not read", not as a finding. |
| `SINGLE_SOURCE` | the oracle has exactly one source. |
| `ORACLE_NOT_LEGIBLE` | the oracle kind is `unknown` or `sep40-other`. |
| `STALE_WINDOW_WIDE` | `maxAgeSeconds > wideStaleSeconds`. |
| `DEVIATION_UNBOUNDED` | Blend oracle aggregator only: the asset's `maxDevPct` is missing, ≤ 0 or ≥ 100. |

Liquidity (needs a price and depth):

| Flag | Fires when |
|---|---|
| `UNPRICEABLE` | `priceUsd` is null, or no venue has depth and there is no reference price. |
| `THIN_ASK_DEPTH` | ask depth within the band × price < `thinAskDepthUsd`. |
| `CHEAP_TO_MOVE` | `costToMoveUp < cheapToMoveMaxUsd`. |

## 4. The manipulable decision

```
manipulable =
  usable as collateral
  AND borrowable against it > 0
  AND (CHEAP_TO_MOVE or THIN_ASK_DEPTH)
  AND (DEVIATION_UNBOUNDED or NO_CROSS_SOURCE_MEDIAN)
```

`borrowableAgainstUsd` is `poolBorrowableOtherUsd` when usable as collateral, else 0. The ratio shown is `borrowableAgainstUsd / costToManipulateUsd` when both are positive, else none.

## 5. Known limits of this version (to be addressed by M5-M8)

- One-sided: only an upward move of the collateral is priced. Pushing a borrowed asset's price down, and the break-even `1/(c_factor × l_factor) − 1` (RK-01), are not used.
- Cost to touch a price, not to hold it across the oracle's update and staleness windows.
- No dead-market, frozen-price or derived-price checks.
- Venues: SDEX, classic AMM and Aquarius constant-product only.
- `UNPRICEABLE` and unread oracle builds are shown, but the decision does not rank Unknown above a pass.
- History: SDEX only (Horizon keeps no historical pool reserves).
