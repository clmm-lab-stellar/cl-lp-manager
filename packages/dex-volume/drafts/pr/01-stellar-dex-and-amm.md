# PR draft: Stellar DEX (SDEX) and Stellar AMM volume

**Status: draft, not posted. The user opens it.**

Title: `stellar-dex, stellar-amm: track volume of Stellar's built-in order book and liquidity pools`

---

Adds daily volume for two existing Stellar listings that have TVL but no volume:

- `dexs/stellar-dex/index.ts`: **Stellar DEX**, the order book built into the Stellar protocol.
- `dexs/stellar-amm/index.ts`: **Stellar AMM**, the constant-product liquidity pools built into the protocol (CAP-38).
- `helpers/stellar.ts`: shared Horizon helper (time → ledger search, trade paging, one-leg rule). No new dependencies.

Links: website https://stellar.org · X https://x.com/StellarOrg · docs https://developers.stellar.org/docs/learn/fundamentals/liquidity-on-stellar-sdex-liquidity-pools · Horizon trades API https://developers.stellar.org/docs/data/apis/horizon/api-reference/resources/trades

Server-side follow-up after merge: `dimensions: { dexs: "stellar-dex" }` and `dimensions: { dexs: "stellar-amm" }`.

## Methodology

- Source: public Horizon `/trades`, filtered by `trade_type=orderbook` (SDEX) or `trade_type=liquidity_pool` (AMM). Every crossed offer or pool swap is one Horizon trade, recorded on-chain in ledger metadata.
- Window: `[startTimestamp, endTimestamp)` is mapped to the exact ledger range `[first ledger closing ≥ start, first ledger closing ≥ end)` with a search over `/ledgers/{seq}` (Stellar is in `getBlock`'s blacklist, so `getFromBlock` is not available). Trades are paged from cursor `fromLedger << 32` and stop at the first trade in `toLedger`. A short page before `toLedger` throws, so an unfinished hour is never stored.
- Volume: one side per trade, the USDC, EURC or XLM side (`coreAssets.json` `stellar`), preferring USDC, then EURC, then XLM, as `addOneToken` does. Trades between two other assets are not counted.
- Excluded: trades where the issuer of either traded asset is a party. On 2026-11-02 between 12:00 and 13:00 UTC, Circle's USDC issuer swapped $3.26M of USDC 1:1 into another asset through the order book. That is issuance or redemption, not trading. Without this rule that hour would read $3.29M instead of about $25k.
- `version: 2`, `pullHourly: true`.

## Pre-answered review questions

- **Measured numbers (2026-11-02 12:00-13:00 UTC).** These come from the same logic run locally and are priced with Horizon XLM/USDC VWAP, not DefiLlama prices:
  - SDEX: 3,533 trades, 3,256 counted, about $24.9k.
  - AMM: 39,188 trades, 2,671 counted, about $7.0k.
- **Does the trade paging miss anything?** It was checked over 24 h of XLM/USDC ending 2026-11-03 22:15 UTC. The trade count and USDC volume equal Horizon's own `/trade_aggregations` exactly. Stellar Expert's market endpoint shows 1.2% more trades and 6.9% more volume. Its 24 h window is not aligned with ours, and we have not yet explained the gap.
- **Zero days?** Not expected: both venues trade every minute.
- **Overlap with existing listings.**
  - `dexs/Scopuly` (marked `doublecounted`) and `dexs/stellarx` report pool volume seen through those front-ends. Both draw on the same protocol pools as Stellar AMM.
  - StellarX has no protocol listing today.
  - Aggregators that route through SDEX (LumAgg, Soroswap Aggregator, BIM) are already aggregator listings.
- **Open PRs?** None in dimension-adapters for either venue. We searched PRs, issues and code on 2026-11-03.
- **Request cost.** Measured over the same hour:
  - SDEX: about 18 Horizon trade pages per hour.
  - AMM: about 196 pages per hour. Most AMM trades are tiny bot swaps in pools holding none of the three core assets.
  - Ledger search: a few `/ledgers/{seq}` calls per window boundary (estimate, not counted separately).
- **History.**
  - `horizon.stellar.org` keeps a rolling history of about 410 days. On 2026-11-03 its oldest ledger closed on 2025-09-18, and older ledgers return 410. `start` is therefore `2025-09-19`, and that date moves forward.
  - Older days need a warehouse. A Dune variant over `stellar.history_trades` is sketched below. It has not been run.

## Alternative source (untested sketch, for maintainers who prefer Dune)

```sql
-- trade_type: 1 = order book (SDEX), 2 = liquidity pool (AMM)  [Hubble data dictionary]
-- asset type / amount units in Hubble's history_trades not verified; check before use
SELECT
  CASE WHEN buying_asset_type = 'native' OR selling_asset_type = 'native' THEN 'XLM' END AS has_xlm,
  SUM(CASE WHEN selling_asset_code = 'USDC' AND selling_asset_issuer = 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN' THEN selling_amount
           WHEN buying_asset_code  = 'USDC' AND buying_asset_issuer  = 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN' THEN buying_amount END) AS usdc_leg
FROM stellar.history_trades
WHERE closed_at_date = DATE '<day>' AND trade_type = 1
  AND selling_account_address NOT IN (COALESCE(selling_asset_issuer, ''), COALESCE(buying_asset_issuer, ''))
  AND COALESCE(buying_account_address, '') NOT IN (COALESCE(selling_asset_issuer, ''), COALESCE(buying_asset_issuer, ''))
GROUP BY 1
```

## Before opening

1. Copy the three files into a fork. Do not copy the `LOCAL SHIM` files.
2. Run `pnpm test dexs stellar-dex <day+1>` and `pnpm test dexs stellar-amm <day+1>` for two or three recent days in the fork, then paste the output here.
3. Re-check that no new Stellar volume PR has appeared since 2026-11-03.
