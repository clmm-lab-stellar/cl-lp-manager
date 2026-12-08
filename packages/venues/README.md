<!-- SPDX-License-Identifier: Apache-2.0 -->
# @sik/venues

Venue constants and pure venue maths shared by the packages (LLR-006, milestone M4). No I/O and no SDK dependency.

## What moved here

| Export | Was in | Now imported by | Note |
|---|---|---|---|
| `SUSHI_FACTORY` | `cl-backtest/src/data/sushi.ts`, `dex-volume/src/adapters/sushiStellar.ts` (the same string in both) | both, re-exported from the old modules | Sources: sushi-labs/sushi `SUSHISWAP_V3_FACTORY_ADDRESS` and DefiLlama `sushi-stellar` `FACTORY`, both read 2026-11-03 |
| `AQUA_API` | `cl-backtest/src/data/aquarius.ts`, `lending-risk/src/amm.ts` (the same string in both) | both, re-exported from the old modules | |
| `cpCostToMoveUp`, `cpSwapOut`, `CpMove` | `lending-risk/src/amm.ts` only | lending-risk, re-exported from `amm.ts` | Moved without changes (LRL-015). The recorded check against an Aquarius pool's own `estimate_swap` stays in `lending-risk/scripts/amm-validation.ts` and `lending-risk/test/amm.test.ts`. |

Old import paths still work, so no caller had to change. Recorded demo data regenerates byte-identical (`scripts/check.sh`, evidence in `work/LLR-006/`).

## Not merged, and why

These look like duplicates but behave differently. Merging them would change a recorded number or a failure mode, so each package keeps its own copy for now.

1. **Sushi `pool_created` decoder.**
   - cl-backtest `decodePoolCreated(ExpertEvent)` takes a Stellar Expert record and decodes `bodyXdr` itself. It keeps `fee` and `tick_spacing` and coerces fields with `String()` and `Number()`, so a missing field becomes `"undefined"` or `NaN` without an error.
   - dex-volume `decodeSushiFactoryEvent(topics, body)` takes an already-decoded body from any source: Stellar Expert, the committed registry snapshot or RPC `getEvents`. It returns `undefined` for other topics, throws when `pool_address`, `token0` or `token1` is missing, and drops fee and tick spacing.
2. **Sushi `swap` decoder.**
   - cl-backtest `decodeSushiSwap(ExpertEvent, t0, t1)` returns human-unit floats: amounts divided by decimals, price from `sqrt_price_x96`, and liquidity scaled by the mean of the two tokens' decimals. It returns `null` for non-swap topics and checks no fields, so a missing amount fails with a generic `TypeError` from `BigInt`.
   - dex-volume `decodeSushiSwap(RpcEvent)` returns exact `bigint` `amount0` and `amount1` only, and throws if they are missing.
   
   Volume is counted in stroops, so routing dex-volume through the float decoder would lose exactness. Routing cl-backtest through the bigint one would change its failure behaviour.
3. **Aquarius readers.** They call different endpoints and queries through different clients and fixture formats, and they use different types (`AquaListItem` has `swap_killed`; `AquaPool` has the USD fields). One shared reader would ask for different URLs, so the recorded fixtures would no longer match.
   - lending-risk `AquariusIndex` reads `/pools/?size=100&page=N` (every pool type, up to 10 pages) for discovery only, then re-reads reserves on-chain.
   - cl-backtest reads `/pools/?pool_type=concentrated&size=100` (one page), `/statistics/pool/{address}/`, the gecko-terminal events feed and Stellar Expert trade events.
4. **Event id to ledger.**
   - cl-backtest `ledgerFromPagingToken` treats an empty TOID as ledger 0.
   - dex-volume `ledgerOfEventId` checks that the TOID is digits and throws otherwise.
5. **Stellar Expert event paging.** cl-backtest `expertContractEvents` and dex-volume `contractEvents` differ in:
   - direction and stop rule (`desc` with `sinceTs`, against `asc` with `untilTs`);
   - page cap (2,000 against 200);
   - caching of the first page;
   - handling of a missing `_embedded`.
6. **ScVal body decode.** cl-backtest `decodeBody` and dex-volume `decodeScVal` are the same one line (`scValToNative(xdr.ScVal.fromXDR(b64, "base64"))`). They were not moved, so that this package stays free of `@stellar/stellar-sdk`. Revisit in M5, when venue readers move here.
7. **CAP-38 maths, second copy.** ADR-0001 counts two copies. The second is `sdex-orderbook/crates/core/src/pool_math.rs` (Rust), which stayed outside this repository. The two were not compared here. A shared golden-vector run is DT-02 work (M9).
