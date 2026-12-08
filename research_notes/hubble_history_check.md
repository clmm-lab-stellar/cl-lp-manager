<!-- SPDX-License-Identifier: Apache-2.0 -->
# Can Hubble give us market depth at a past ledger?

Date: 2026-12-08.

**Question.** Should the merged project keep building its own history engine (`sdx` from sdex-orderbook: rebuild the SDEX book from archives and the ledger lake), or can SDF's public BigQuery dataset, Hubble (`crypto-stellar.crypto_stellar`), answer "how deep was the market at ledger X" instead?

**How checked.** I read SDF's Hubble documentation through the stellar-docs search and file tools, pages under `docs/data/analytics/hubble/`.
- I did not run any BigQuery query. That needs a Google Cloud project, and running one is the user's decision (G-PAID-API, G-SECRETS).
- Everything below is [Fact] as the docs state it, unless it is marked [Inference].

## What Hubble has

| Need | Hubble table | What the docs say |
|---|---|---|
| SDEX order book at ledger X | `offers` (bronze, state table) | A change log: "each row represents a single change to a ledger entry" (created, updated or deleted), with `offer_id`, `ledger_sequence`, `closed_at`, `pricen`/`priced` (integers), `price` (float), `amount` (**float**) and `deleted`. There is **no** `offers_snapshot` with valid_from/valid_to; only `offers_current`. |
| Classic AMM reserves at ledger X | `liquidity_pools` (bronze) and `liquidity_pools_snapshot` (silver, SCD type 2) | Reserves `asset_a_amount`/`asset_b_amount` (**float**) and `fee`, with `valid_from`/`valid_to`. |
| Soroban pool state at ledger X (Aquarius, Sushi, Blend reserves) | `contract_data` (bronze), `contract_data_snapshot` (silver, SCD type 2) | Per contract and ledger key, with `valid_from`/`valid_to`. The values are contract storage, so we decode them ourselves [Inference]. |
| Contract events (Blend deploys, Sushi pool creation) | `history_contract_events` | A full history log. This is a possible replacement for the Stellar Expert event lists (M7) [Inference]. |
| Trades | `history_trades` | A full history log. |
| Reflector's own prices over time | `reflector_prices_data_sdex_snapshot` (plus `_cex_`, `_fex_`) | Keyed by `asset_contract_id`, `valid_from`. Directly useful for replaying YieldBlox [Inference; columns not read in full]. |

## Limits

- **Cost and access.** "You will need a Google Cloud Project with billing and the BigQuery API enabled". A free BigQuery Sandbox allows limited use. "End users incur the cost to execute queries".
  - The docs show a single query "estimated to cost almost $4".
  - Scanning one bronze table's full history is "on the order of 1 TB".
  - Rebuilding a book at ledger X means reading every offer change for the pair up to X. The table is clustered by `selling_asset_id`, `buying_asset_id` and `last_modified_ledger`, which keeps a per-pair query smaller [Inference].
- **Precision.** Amounts and pool reserves are floats, not exact integer stroops.
  - That is fine for risk estimates.
  - It is not fine for exact checks against a pool's own quote (DT-01) [Inference].
- **Not real time.** "Hubble should not be used for real-time data retrieval". Live reads stay on RPC or Horizon.
- **Third-party pipeline.** The answers are only as right as SDF's ingestion, which is batch Airflow with `batch_id`/`batch_insert_ts`. Its dbt tests are covered in `engineering/data_engineering_practices.md` (Hubble, D52).
- **Offline tests.** Tests can't call BigQuery. Query results would be recorded once as fixtures with provenance (query text, `batch_id` range, date), like every other capture [Inference].

## Not verified

- How far back the `offers` change log goes (from genesis, or a later backfill).
- Whether a book rebuilt from Hubble matches `sdx` and Horizon at the same ledger.
- The real cost of one per-pair rebuild.

All three need one test query in the user's Google Cloud project. The cheapest test: the USTRY/USDC book at the YieldBlox ledger, compared with the recorded `sdx` and Horizon book at a matching ledger.

## What it means for the plan [Inference]

Hubble covers more of what the history work needs than `sdx` does: book, classic pools, Soroban pool state, events, trades and Reflector prices. Our own engine would then matter for only two jobs:
- being free and independent of SDF's pipeline;
- exact integer amounts.

If one test query confirms the history coverage and the cost, the M7, M8 and M11 Rust work can shrink to "record Hubble query results as fixtures", and `sdx` becomes an optional cross-check rather than a module to build out.
