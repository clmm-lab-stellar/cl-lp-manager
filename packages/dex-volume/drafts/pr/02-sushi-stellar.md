# PR draft: Sushi Stellar (SushiSwap V3 on Soroban) DEX volume

**Status: draft, not posted. The Dune SQL has not been run (no Dune access): run it before opening (see "Before opening").**

Title: `sushi-stellar: track SushiSwap V3 volume on Stellar from raw contract events`

---

Adds `dexs/sushi-stellar/index.ts`: daily volume for the existing **Sushi Stellar** listing (TVL-only today, parent Sushi), from Soroban contract events in Dune's `stellar.history_contract_events`. Same pattern as the merged `dexs/soroswap` adapter (Dune, `version: 1`, events deduplicated on `contract_event_xdr`).

- Website: https://www.sushi.com (Stellar app under `/stellar`)
- X: https://x.com/SushiSwap
- Docs / addresses: factory `CD3KRKGDRVWPXVB3VXLUMQKMX6XZ6Q2H334IVZD4XXNAMKSRVQL5GLYF` is `SUSHISWAP_V3_FACTORY_ADDRESS` in Sushi's SDK: https://github.com/sushi-labs/sushi/blob/master/src/stellar/config/simple-constants.ts (same factory the TVL adapter `projects/sushi-stellar` uses)
- Server-side follow-up after merge: `dimensions: { dexs: "sushi-stellar" }` on the Sushi Stellar listing.

## Methodology

- Pools: every `pool_created` event of the factory (body `{fee, pool_address, sender, tick_spacing, token0, token1}`). 66 pools on 2026-11-03.
- Swaps: pool events with the single topic `Symbol("swap")`, body `{amount0, amount1, liquidity, recipient, sender, sqrt_price_x96, tick}`. Amounts are signed from the pool's side, as in Uniswap V3.
- Volume: one side per swap, the absolute amount of the USDC, EURC or XLM leg (coreAssets.json `stellar`), preferring USDC. Pools holding none of the three are skipped. V3 `amountIn` already includes the fee, so the number is gross.

## Pre-answered review questions

- **Zero days?** Measured activity is steady: 7 swaps (USDC side $1,439) in 2026-11-02 12:00-13:00 UTC and 45 swaps ($7,031) in 2026-11-03 15:00-17:00 UTC, from Stellar RPC `getEvents` on the same pools with the same decoding (local harness, not Dune). A zero day would be unusual and worth a look.
- **Why might it differ from Sushi's own UI?** Only the core-asset leg is counted; swaps in pools without USDC/EURC/XLM are left out (none in the two sampled windows).
- **Related listings / open PRs?** None for Sushi on Stellar in dimension-adapters (searched PRs, issues and code on 2026-11-03).
- **Fee rate?** Not tracked in this PR (volume only). Fee tier per pool is in the `fee` field of `pool_created`; protocol fee was set to 1/4 on 2026-04-02 (`set_protocol_fee` event: `fee_protocol0/1` 0 → 4). A fees adapter can follow.

## Before opening (must do)

1. Run the query on Dune for three recent days and check it returns rows (if `topics_decoded`/`data_decoded` use a different JSON shape than the Soroswap query assumes, the regexes return NULL and the adapter throws on `undecoded > 0`).
2. Compare the USDC-side total for one of those days with `node src/cli.ts run sushi-stellar --start <day> --end <day+1>` in `projects/defillama-adapters` (RPC keeps ~7 days, so pick a day inside that window). Paste both numbers here.
3. `pnpm test dexs sushi-stellar <day+1>` in the fork.
