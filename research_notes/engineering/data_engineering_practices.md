# Data engineering practices: how other chain-data teams built indexers, adapters and analytics, and what went wrong

Research date: 2026-11-28. Scope: practices to copy for the liquidity-lending-risk monorepo (Blend risk scanner, DefiLlama volume adapters, CL LP backtester and vault, `sdx` SDEX order-book engine), and for the next build (shared fetcher, event index from the public ledger lake, depth at any past ledger, CL and stable-swap math checked against on-chain quotes, volume adapters).

Labels: **[Fact]** = I read it in the primary source listed. **[Company claim]** = the vendor or author says it about their own work and I did not check it. **[Inference]** = my reasoning. **[Snippet]** = taken from a search-result summary because I could not open the page. Treat [Snippet] as unverified.

Sources I could not open are listed at the end of Section 4.

---

## 0. Engineering rules for this project

Each rule says what to do, then the evidence behind it.

- **R1. Register venue math only after it matches the venue exactly.** Each pool reader (constant product, CL, stable-swap, Blend interest) gets a differential test against the venue's own quote function. Run it through `simulateTransaction` at a pinned ledger, and record the result as a fixture. Require a stroop-exact match, with no tolerance. Do not register a pool type or pool that fails. This is what `curve-math` does for every Curve pool against on-chain `get_dy`. Its README says: "Pools that don't match are not registered" [Company claim, D35]. Orca ships one Rust math core and tests it with `proptest` [Fact, D36].
- **R2. Write each piece of math once.** Orca builds its TypeScript `@orca-so/whirlpools-core` from the Rust `orca_whirlpools_core` crate with `wasm-pack`, so both languages run the same code [Fact, D36]. For us, CL and stable-swap math should live in Rust (`sdx` or a `math` crate), with TypeScript calling it through wasm. Two hand ports would drift apart [Inference].
- **R3. Treat rounding direction as a documented invariant.** Test it with property and fuzz tests, and add a regression test after every incident on any chain. Trail of Bits on Balancer (Nov 2025): "rounding must favor the protocol" "is insufficient to capture edge cases", and "fuzzing is the most effective technique for this type of invariant testing" [Fact, D31]. KyberSwap Elastic and Vyper/Curve also slipped through thin tests [Snippet D34; Fact D33].
- **R4. Never apply data across a gap.** Every consumer checks contiguity before it applies anything: ledger `N+1` must carry `previous_ledger_hash == hash(N)`, and event cursors must be strictly increasing. On a gap, discard local state and rebuild from a snapshot, as Binance's order-book procedure does: "Discard your local order book and restart the process from the beginning" [Fact, D24]. Hubble runs `ledger_sequence_increment` and `no_missing_ledgers` tests on production data [Fact, D52]. Galexie added `detect-gaps` because parallel exports leave holes [Fact, D43].
- **R5. Anchor the data lake to a trusted hash.** SEP-54 lakes "carr[y] no proof that the ledgers in a data store are the ledgers the network closed" [Fact, D42]. Before indexing a range, verify the header hash chain back to a checkpoint hash from a history archive (stellar-core has `verify-checkpoints` and `--trusted-checkpoint-hashes`) [Fact, D46]. Also check that `networkPassphrase` in `.config.json` matches the network. Horizon added the same passphrase check for archives [Fact, D42, D50].
- **R6. Run a state verifier on every checkpoint.** Every 64-ledger checkpoint, compare `sdx`'s rebuilt offers and pool reserves with the history-archive bucket state at that checkpoint. On a mismatch, mark the output invalid and stop serving it. Horizon does exactly this and blocks the affected endpoints [Fact, D48, D47]. It also pins a `StateVerifierExpectedIngestionVersion` constant so a test fails if ingestion changes without the verifier [Fact, D47].
- **R7. Check order-book invariants all the time and count every breach.** The book must never be crossed (best bid < best ask), hold no zero-amount levels, keep levels strictly sorted, and every offer must reference a live account and trustline. dYdX runs periodic `uncross-orderbook` and `delete-zero-price-levels` jobs on its Redis book and increments a `crossed_orderbook` metric [Fact, D28]. That a production indexer needs these repair jobs shows reconstructed books drift [Inference]. For us a crossed book is a bug to fail on, not something to quietly repair [Inference].
- **R8. Compare versions with whole-output hashing.** For every `sdx` or fetcher change, run old and new code over the same ledger range. Dump canonical, sorted outputs, compare SHA-256 first, and run `diff` only on a mismatch. List each excluded non-deterministic field and say why it is excluded. Horizon's `verify-range` does this for its whole history DB, and documents why it skips `tx_meta` [Fact, D49].
- **R9. Keep golden files small, regenerate them on purpose, and review every diff.** stellar-etl regenerates golden files only on an explicit flag and treats an unexpected diff as "a real finding, not noise" [Fact, D51]. Dune: "Large seeds slow down CI" [Fact, D12].
- **R10. Run reconciliation assertions on full runs, with a registry of known exceptions.** These are not unit tests. They check that tx and op counts per ledger equal the header counts, that circulating supply is never negative, that no days are missing, and that each known exception is a registered row in a seed CSV, checked by its own test. Hubble's dbt project does all of this [Fact, D52].
- **R11. Encode volume rules as tests, because CI cannot catch them.** Count one side only and gross of fees. Never sum base + quote. Never count both a maker row and a taker row for one fill. Count only user swaps, never LP deposits or protocol rebalances. Watch for wash trading on low-fee chains [Fact, D3]. DefiLlama states its CI does not cover wash-trading filtering or double counting; that is left to human and AI review [Fact, D2, D4]. Our adapters need explicit fixtures for path payments (multi-hop = several trades), LP-pool fills, and self-trades [Inference].
- **R12. Every number carries its methodology and provenance.** Each output records the methodology id, data source (lake path or RPC URL), ledger range, end-ledger hash, network passphrase, code git SHA, schema version and input SHA-256s. DefiLlama requires `methodology` and `breakdownMethodology` on every adapter. It also asks contributors to say in the PR up front "Why do the numbers differ from the protocol's own dashboard?" and whether "a refill [is] needed and from which date" [Fact, D1].
- **R13. Fail loudly, and retry only transient errors.** DefiLlama: "Never swallow errors silently… Do NOT wrap adapter logic in try/catch just to ignore errors" [Fact, D1]. graph-node learned to retry RPC timeouts instead of failing, and to retry "any error that is not known to be deterministic" [Fact, D16]. Classify each fetcher error as deterministic (bad XDR, contract trap) or transient (429, timeout), and never turn either into a silent `0` [Inference].
- **R14. Do not publish volume you cannot audit.** DefiLlama delisted Aster's perp volume on 2025-10-05 because "Aster doesn't make it possible to get lower level data such as who is making and filling orders" [Fact, D10]. On Stellar, both accounts of every SDEX and AMM fill are on-chain, so a self-trade or circular-trade filter is possible and should be published as a separate series. Do not delete the trades silently [Inference].
- **R15. Fixes are not retroactive unless you re-ingest, so keep a log.** For each fix, log "fix → re-run from ledger X", and mark adapters as backfillable only if every input can be rebuilt at a past ledger. Horizon's rounding-slippage exclusion needed a reingest "starting from protocol 18 (ledger `38115806`)". Its fix for operations missing from account history "will not retroactively include these operations" [Fact, D50]. DefiLlama's `timetravel` must be `false` when an adapter reads a live list from an API [Fact, D8].
- **R16. Backtests use only point-in-time inputs and must survive an out-of-sample check.** Inputs must be pool state as of ledger L. Include pools that later died. Model your own liquidity diluting the fee share (Revert's backtester exposes a `:dilute-fees?` option [Fact, D41]). Report LVR, the adverse-selection cost [Snippet D39], next to fee APR. Validate against realized fees of real LP positions that were not used for fitting. The framework paper I read validated in-sample [Fact, D40]; Loesch et al. found 49.5% of Uniswap v3 LPs negative, May–Sep 2021 [Snippet, D38].
- **R17. CI includes a sync-to-pinned-hash test with unwind.** reth's 6-hourly `sync` job syncs to block 100000, checks the pinned tip hash, then unwinds [Fact, D23]. Our version: `sdx` replays a pinned ledger range from the lake and asserts the end-ledger hash plus a state digest. It then re-runs from the midpoint, and both runs must give byte-identical output [Inference].
- **R18. One schema source for both languages, with large integers as strings.** Generate TS types and JSON Schema from the Rust types with `ts-rs` and `schemars` [Fact, D54]. Encode i64 stroops and i128 Soroban amounts as decimal strings in JSON, because JS `number` loses precision above 2^53 [Inference]. Share golden vectors across both test suites [Inference].

---

## 1. Practices by system

### 1.1 DefiLlama (DefiLlama-Adapters for TVL, dimension-adapters for volume and fees)

**How a PR is tested**
- **Test commands.** Contributors run `pnpm test <type> <adapter> [YYYY-MM-DD] [chains]`, e.g. `pnpm test fees cctp 2026-08-01 stellar,solana`. Custom RPCs go in `.env` as `{CHAIN}_RPC` [Fact, D6]. TVL uses `node test.js projects/aave/v3.js 2024-10-16` [Fact, D7].
- **CI test job.** CI (`test-adapter.yml`) works out which adapter files changed, runs `npm run test` on each, posts the output as a PR comment, and fails if the log contains `---- ERROR ----` [Fact, D5]. CI also runs `pnpm run ts-check` and `ts-check-cli` [Fact, D2].
- **What CI does not cover.** "CI does not cover source quality, economic classification, chain completeness, wash-trading filtering, double counting, or PR metadata correctness" [Fact, D2].
- **Manual checklist after the test passes.** "Do not stop at 'it passed'". Check for no NaN, no negatives unless `allowNegativeValue` is justified, plausible values, `start` and historical windows behaving as expected, hourly slices summing over 24h, and every breakdown label documented [Fact, D2].
- **AI reviewer.** A CodeRabbit config runs custom pre-merge checks: an income-statement balance (`dailyFees = dailyRevenue + dailySupplySideRevenue`), `pullHourly` required on v2 adapters, Dune adapters must be v1, no `noTarget` log scans, and no try/catch that swallows errors [Fact, D4].

**Common rejection reasons** [Fact, D1, D2, D4, D7]: npm dependencies; `.js` files; an API where on-chain logs exist ("stricter about on-chain… where you suspect wash trading"); hard-coded rates without a source comment; edits to lockfiles, `package.json` or `.github/*`.

**Double counting**
- For perps, track "TAKER volume only". For aggregators, track routed volume only. For bots and routers, "don't add both buy and sell legs". "Some order books emit a maker row AND a taker row for the same fill; summing both double counts". "Never sum `base_volume + quote_volume`" [Fact, D3, D4].
- Methodology page: "We don't double-count within the same protocol" [Fact, D9].

**Wash trading**
- "Apply minimum TVL percentage rules for pools with very low fee percentages (like 0.01%)". "Be extra vigilant on Solana due to lower transaction fees". "Remove affected pairs during farming campaigns that incentivize wash trading" [Fact, D3].
- To check whether an API reports one side only: "compare a low-liquidity pair's minute candle against its trade history" [Fact, D3].

**Missing data and backfill**: hourly v2 adapters key on `options.startTimestamp`, not `startOfDay` [Fact, D1]; `timetravel: false` when the adapter depends on a live contract list from an API [Fact, D8]; PRs state whether a refill is needed and from which date [Fact, D1]; on redeploys, "use date-based contract switching, don't change start/contract address" [Fact, D4].

**What this means for our upstream drafts** [Inference]: make the SDEX, classic-AMM, Sushi and Phoenix adapters v2 with `pullHourly: true`, no new npm dependencies, with `methodology` and `breakdownMethodology`, and pre-answer why numbers differ from Stellar Expert or the venue UI. Horizon `/trades` is an API, not on-chain logs, so expect reviewers to ask for an on-chain path; the ledger-lake event index is that path.

### 1.2 Dune Spellbook (dbt on Trino)

**CI ("dbt slim ci")** [Fact, D11]: runs `dbt seed`, `dbt run` and `dbt test` filtered to `state:modified` with fail-fast, then runs incremental models a second time and tests again "to ensure incremental logic runs as expected". CI tables stay queryable for about 24h; upstream models come from prod. Dune warns: "a green check success on CI tests does not guarantee a fully successful PR… Query the CI tables and monitor data quality!"

**Required tests** [Fact, D13]
- `dbt_utils.unique_combination_of_columns` on exactly the model's `unique_key`, plus `not_null` on each key column.
- The reason for `not_null`: "NULLs in unique key columns cause merge lookups to fail silently in Trino, leading to duplicates".

**Seed tests, which is how Dune catches wrong decoding** [Fact, D12, D13]
- Sector-level spells (e.g. `dex.trades`) need a hand-built CSV of expected output rows, with unique keys and the fields under test.
- A generic test (`check_dex_base_trades_seed` → `check_seed_macro`) compares model output with the seed. "Any mismatch fails the test".

**Schema contracts** [Fact, D11, D13]: a script makes every spell declare a schema; a column-type macro exists but is "not widely used currently".

**Lesson for us** [Inference]
- The seed pattern is our "golden expected rows" for each venue decoder: a few hand-verified trades per venue, each with tx hash and ledger, checked against decoded output in CI.
- Running the incremental path twice catches cursor and resume bugs. We should run every indexer twice, cold and resumed, and require identical output.

### 1.3 The Graph (subgraphs, POI, Matchstick) and StreamingFast (Firehose, Substreams)

**Proof of Indexing (POI)**
- Indexers must present "a valid and recent POI" to claim rewards. Disputes resolved for the fisherman lead to slashing [Fact, D14].
- Edge & Node built Graphix, "a cross-checking system for indexing and query results", which uses POIs to find where indexers disagree [Fact, D15].
- Search summaries say Edge & Node attributes most discrepancies to upstream RPC providers, and that a POI dispute (GDR #47) was traced to bad RPC input [Snippet; the forum post I opened, D15, did not say this].
- A tool called PoiPal binary-searches for the first block where POIs diverge [Snippet].

**Determinism** [Fact, D16]
- graph-node devs noted that "timeouts are currently treated as a fatal subgraph error", which makes failures depend on the provider. They moved to retrying "any error that is not known to be deterministic".
- A graph-node release note reportedly fixed retries that did not clear the entity cache and made POIs inconsistent [Snippet, graph-node releases page].

**Matchstick** [Fact, D17]: unit tests for mapping handlers with mocked events and contract calls, `assert.fieldEquals(entityType, id, field, expected)` store assertions, and a `--coverage` mode.

**Substreams cursors and reorgs** [Fact, D18]
- "The user **must** persist the cursor".
- On a fork, a `BlockUndoSignal` "contains the latest valid block… and a cursor".
- "If you commit cursors in the BlockUndoSignals, you don't need to mind about disconnections amid forks."

**Firehose flat files** [Fact, D19]: "Merged blocks files are also referred to as `100-blocks files`" (dbin-packed protobuf blocks); transient one-block files let the merger collect every visible fork, so a 100-block file "can include multiple versions" of a block number.

**Lesson for us** [Inference]
- Stellar closes ledgers with SCP finality, so reorg handling mostly disappears.
- The cursor discipline still applies. The event index should commit its cursor (last ledger plus its hash) in the same transaction as the data.
- A POI-style digest per checkpoint (a hash of all index rows up to ledger L) lets two runs, or two operators, find the first point where they disagree with a binary search.

### 1.4 Reth, Hive, cryo (differential testing, staged sync, flat-file extraction)

**reth CI** [Fact, D22]: separate workflows for unit, integration, `sync`, `stage`, `hive` and `kurtosis` (a devnet with Assertoor checks).

**reth sync test** [Fact, D23]
- Runs on a cron (`0 */6 * * *`).
- Syncs mainnet to block 100000 with `--debug.tip <hash>`, checks the stored header against the pinned hash, then unwinds 100 blocks and unwinds to a pinned block hash.
- Builds use `sccache` and `Swatinem/rust-cache` with `cache-on-failure: true`.

**Hive** [Fact, D21]: "a system for running integration tests against Ethereum clients"; EF instances check "consensus, p2p, and blockchain compatibility", and the README lists bugs it found in go-ethereum, Nethermind and Besu.

**cryo** [Fact, D20]: parquet output in block-range chunks (`--chunk-size`, default 1000); `--align` gives regular boundaries (1000, 2000 rather than 1106, 2106); existing files are skipped unless `--overwrite`; `--reorg-buffer` saves only blocks at least that old.

**Lesson for us** [Inference]
- Aligned, immutable, skip-if-present chunks are the right shape for our event index: one parquet file per 64-ledger-aligned range (matching checkpoints), named by range.
- A "reference client" for us is Horizon (order book and trades), stellar-core (state at checkpoints) and the venue contract itself (quotes).

### 1.5 Order-book reconstruction

**Binance (sequence numbers)** [Fact, D24]
- Buffer the stream, then fetch a snapshot. If `lastUpdateId < U`, fetch again.
- Drop buffered events with `u <= lastUpdateId`.
- If `U > local_id + 1`, "you have missed some events… Discard your local order book and restart".
- Caveat: the snapshot holds at most 7500 levels per side, so "you won't learn the quantities for the levels outside of the initial snapshot unless they change".

**Kraken (checksum)** [Snippet, D25]: CRC32 over the top 10 levels (asks, then bids; decimal point and leading zeros stripped), with a worked expected value (3310070434) for testing an implementation.

**OKX (moved from checksum to sequence IDs)** [Fact, D26, read on a mirror signed "Team OKX"]: from 23 June 2026 (demo 2 June) the `checksum` on `books`, `books-l2-tbt` and `books50-l2-tbt` "will always return 0"; users must "migrate from checksum to seqId/prevSeqId to verify data continuity".

**Hyperliquid node** [Fact, D27]: writes hourly raw book diffs, order statuses and fills (`--write-raw-book-diffs`, `--write-order-statuses`, `--write-fills`) plus state snapshots every 10,000 blocks; `compute-l4-snapshots` derives the full per-order book from a snapshot.

**dYdX v4 indexer**
- Postgres holds on-chain data, Redis the off-chain book, and Kafka connects the services [Snippet, D29].
- Periodic "roundtable" tasks include `uncross-orderbook`, `delete-zero-price-levels`, `cancel-stale-orders`, `orderbook-instrumentation` and `track-lag`. `track-lag` compares the indexer's block with its full node, a validator and a second full node [Fact, D28].

**Serum/OpenBook-style event queues** [Snippet, D30]: a ring buffer whose header holds `head`, `count` and `seq_num`; readers compute missed events from the last seen `seq_num`, capped at buffer length, so a reader that falls further behind loses events.

**Lesson for us** [Inference]
- `sdx` has an advantage over CEX rebuilders. The history-archive bucket snapshot is the full state, with no depth cap, and every later change is in LedgerCloseMeta. So the "snapshot + contiguous diffs" method is exact if R4–R6 hold.
- Add our own per-ledger book digest, e.g. SHA-256 of the canonical offers set, or a CRC32 over the top N levels in Kraken style. That gives replays and live runs a cheap equality check.
- Do not rely on any venue-supplied checksum. OKX removed theirs.
- `/paths` mismatches are expected. Horizon computes `/paths` from an in-memory graph on ingesting instances [Fact, D48], with its own search limits. Compare our path results on properties (each path executable at ledger L, amount monotone) rather than requiring equality with Horizon.

### 1.6 AMM math ports checked against on-chain behaviour

**curve-math (Rust port of Curve)** [Company claim, D35]
- "Every registered pool is **differentially fuzz-tested** against its on-chain `get_dy`… compared with an on-chain call at the same block. The test requires **exact wei-level match**".
- The README table claims 1192/1192 Ethereum, 206/206 Base and 209/209 Arbitrum live pools, last indexed 2026-08-19.
- The repo is split into `curve-math` (pure math) and `curve-adapter` (discovery and variant detection), and also benchmarks against revm running the pool bytecode.

**Orca Whirlpools** [Fact, D36]: one monorepo (Anchor program, Rust SDK, TS SDK; nx, yarn workspaces, Cargo workspace). The TS core is built from the Rust crate with `wasm-pack` and tested with `vitest`; the Rust core uses `proptest`; verifiable builds tie the on-chain program hash to the repo.

**Uniswap v3-sdk vs Quoter** [Snippet, D37]
- Issue #184 says the SDK throws "no tick data provider was given" without full tick data. Local swap simulation is only as correct as the tick set you fetched at the same block.
- QuoterV2 relies on reverted state-changing calls and is not meant to be called on-chain.
- Inference: always fetch ticks and quote at the same pinned ledger, and treat a stale or partial tick set as an error, not as zero liquidity.

**Differential fuzzing practice** [Snippet; Foundry page 404, Zellic page 403]: Foundry's `vm.ffi` calls an external (e.g. Rust) implementation from a Solidity fuzz test and asserts equal outputs; a Zellic audit of a Curve-like pool found precision loss from early integer division in invariant D this way. Rounding incidents are in Section 2 (rows 1–3).

**Lesson for us** [Inference]
- Soroban venues (Phoenix stable and constant-product, Aquarius stable-swap, Soroswap, Blend) can all be simulated at a past ledger with recorded state. Our equivalent of `get_dy` is the venue's `simulate_swap`/quote function via `simulateTransaction`, recorded once and replayed from fixtures.
- A pool type is "supported" only when a fuzz campaign gets 100% exact matches on a sample of live pools.

### 1.7 LP backtesting (look-ahead and survivorship)

**Published evidence**
- Loesch et al. (arXiv 2111.09192): across 17 pools, about $199.3m in fees against about $260.1m in impermanent loss, May 5 to Sep 20, 2021, "leaving half (49.5%) of liquidity providers with negative returns" [Snippet, D38].
- Milionis et al. (arXiv 2208.06046) define LVR, the cost of AMMs trading at stale prices. It remains after hedging and must be paid for by fees [Snippet, D39].
- arXiv 2410.09983 [Fact, D40]: reports reward-modelling error "less than 1%", but compares modelled with actual pool-level fees after tuning parameters to actual rewards (in-sample); gas fixed at 100 Gwei; the authors admit "the liquidity plateau concept… inflates the modeled transaction volume" and that CEX quotes overstate DEX volume.
- Revert's backtester takes `:dilute-fees?` and `:reference-price :hodl` options [Fact, D41]. So whether your own liquidity dilutes your fee share is a modelling choice the user must see.

**Pitfalls to design out** [Inference, grounded in the above]
1. **Look-ahead.** Using a pool's later TVL, volume or fee tier to choose ranges or pools. Fix: the backtest engine may only call `state_at(ledger <= t)`.
2. **Survivorship.** Choosing pools that are big today. Fix: the universe is "all pools that existed at t0", taken from the event index, including pools later drained or abandoned.
3. **Fee over-attribution.** Assuming pro-rata fees with no dilution from your own liquidity and no in-range time. Fix: replay swaps tick by tick with our position inserted, and report diluted and undiluted results.
4. **Price-source mismatch.** Using CEX candles as the pool price. Fix: use pool state at each ledger.
5. **In-sample validation.** Fix: hold out positions. Validate against realized fees of real on-chain LP positions (open/close events from the index) in periods not used for tuning.
6. **Missing costs.** Report LVR and fees as separate lines. Include Soroban resource fees at the actual fee for each ledger.

### 1.8 Stellar: how SDF tests ingestion correctness

**Horizon state verifier** [Fact, D47, D48]
- `StateVerifier` streams history-archive checkpoint entries in batches (`verifyBatchSize = 50000`), normalises them, and compares them with Horizon's DB.
- Any extra or missing entry returns a `StateError`.
- It runs every 64 ledgers and blocks endpoints on corruption. It can be tuned with `--ingest-state-verification-frequency` and `--ingest-state-verification-timeout` [Fact, D50].
- In v30.0.0 the verifier also checks SAC contract balances and stats [Fact, D50].

**Horizon `verify-range`** [Fact, D49]
- A Docker or AWS Batch job.
- Ingests a checkpoint-aligned range with the old and new Horizon builds, using captive core or a Galexie datastore (`--ledgerbackend`, `--datastore-config`).
- Dumps the history tables as ordered CSV, compares SHA-256 hashes, then diffs.
- `BATCH_SIZE` "must be multiple of 64".

**Galexie and the CDP data lake** [Fact, D42, D43]
- Object keys are `<ledgers-path>/<partition>/<batch>.xdr.zst`. The hex prefix is `0xFFFFFFFF - start`, so listings return the newest ledger first.
- A required `.config.json` holds `networkPassphrase`, `ledgersPerBatch` and `batchesPerPartition`.
- The public pubnet lake is `s3://aws-public-blockchain/v1.1/stellar/ledgers/pubnet`, with 1 ledger per batch and 64,000 batches per partition.
- Stores written before v23.0.0 have no `.config.json` and use `.xdr.zstd`.
- `detect-gaps` (since v25.0.0) audits a range for missing ledgers.
- Integrity: "The format carries no proof".

**Version and source traps**
- LedgerCloseMeta is `v0` before protocol 20, `v1` for protocols 20–22 and `v2` from protocol 23 [Fact, D45].
- RPC `getLedgers` metadata "may vary depending on its source": a node's local store depends on its config, while data-lake ledgers "are typically stored with all metadata included" [Fact, D44].
- A ledger "can't be replayed on its own". Catchup starts from the checkpoint (ledgers one less than a multiple of 64) [Fact, D45].

**stellar-etl** [Fact, D51]
- Integration tests compare against golden files.
- CI fails below 55% coverage across `./cmd` and `./internal/transform`.
- It reads from captive core or from a Galexie lake [Fact, D53].

**Hubble QA (stellar-dbt-public)** [Fact, D52]
- Singular tests run as Airflow tasks: `ledger_sequence_increment`, `no_missing_ledgers`, `no_missing_days_in_snapshot`, `num_txns_and_ops` (per-ledger counts must match the header, or "transactions or operations were dropped"), `token_transfers_no_negative_circulating_supply`, `reflector_sdex_vec_matches_index_entries`, and `contract_token_handover_matches_storage`.
- Known exceptions live in a seed CSV that `test_exceptions_valid` itself checks.
- Uses `dbt_utils` and `dbt_project_evaluator`.

**Horizon release reproducibility** [Fact, D59]
- `check_release_hash` rebuilds a tagged release in Docker and compares the package hashes with the published ones.

### 1.9 Monorepo practice for mixed TS and Rust

**Evidence**
- Orca: one repository with `rust-sdk/` and `ts-sdk/` (`client`, `core`, `whirlpool` in each), a Cargo workspace plus yarn workspaces and nx, and changesets for releases. The TS core is built from Rust through wasm [Fact, D36].
- DefiLlama on pnpm workspaces: contributors must not touch `pnpm-lock.yaml` or `pnpm-workspace.yaml`, because that "messes up our CI" [Fact, D7].
- reth caches Rust builds with `sccache` plus `Swatinem/rust-cache`. rust-cache uses the rustc version as part of its cache key [Fact, D23, D55].
- Schema tooling: `ts-rs` (Rust to TS declarations), `typeshare` (Rust to TS, Swift, Kotlin and others via serde), `schemars` (Rust to JSON Schema) [Fact, D54].

**Recommended layout** [Inference]
- **Directories.** `crates/` (sdx, math, xdr-io, schema) and `packages/` (fetcher, adapters, risk-scanner, backtester, wasm wrapper of `crates/math`).
- **Schema.** `schema/` holds the JSON Schemas generated by `schemars`. Commit them, and have a CI job fail if regeneration produces a diff.
- **Fixtures.** `fixtures/` is content-addressed by SHA-256 (as the risk scanner already does) with a `manifest.json` per fixture recording network, ledger range, source URL, end-ledger hash and fetch date. Large ledger ranges stay in object storage, referenced by hash, and are pulled on demand by the canary and nightly jobs. PR CI uses only small curated ranges, under a size budget that CI enforces.

---

## 2. Failure table

| # | Incident | Date | What went wrong | Rule that would catch it | Sources |
|---|---|---|---|---|---|
| 1 | Balancer V2 Composable Stable Pools exploit | 2025-11-03 | Rounding direction in the stable-pool swap path, present "for many years"; amplified in low liquidity; >$100M across nine networks [Fact] | R3, R1 (rounding-direction invariant plus differential fuzz in low-liquidity regimes) | D31, D32 |
| 2 | KyberSwap Elastic | 2023-11-22/23 | Precision loss and rounding at a tick boundary led to double-counted liquidity; ~$47–48M [Snippet] | R3 (property tests at tick boundaries: liquidity never counted twice when crossing) | D34 |
| 3 | Vyper reentrancy lock bug (Curve pools) | 2023-07-30 | Compiler 0.2.15, 0.2.16 and 0.3.0 allocated a separate lock slot per `@nonreentrant` function. Latent because of "insufficient tests"; the missing cross-function test was added only in 0.3.1 [Fact] | R12 (record toolchain and SDK versions in provenance), R3 (a regression test for each incident class) | D33 |
| 4 | Aster perp volume delisted by DefiLlama | 2025-10-05 | Volume moved in step with Binance's; no maker/taker-level data to rule out wash trading [Fact] | R14 (publish only volume you can audit at account level) | D10 |
| 5 | Horizon `/trade_aggregations` rounding slippage | v2.15.0 | Trades with high "rounding slippage" distorted aggregates. The fix excluded them, but past data needed a reingest from ledger 38115806 [Fact] | R15 (fix log with re-run ledger), R8 (version-to-version diff shows the size of the change). Also our `/trade_aggregations` parity must reproduce this exclusion [Inference] | D50 |
| 6 | Horizon effects order not deterministic | fixed v2.27.0 | "the order of some Horizon effects could vary upon reingestion" [Fact] | R8, R17 (two replays must be byte-identical; sort by deterministic keys) | D50 |
| 7 | Horizon account operations missed InvokeHostFunction | fixed 22.0.3 | Soroban operations left out of the account operations endpoint; the fix is not retroactive [Fact] | R10 (coverage reconciliation per operation type), R15 | D50 |
| 8 | Horizon lookup-table reaper race | fixed 28.0.0 | The reaper deleted `history_accounts` rows that live ingestion was referencing, causing 404s or silently missing records until a reingest [Fact] | R10 (referential-integrity assertions), R13 | D50 |
| 9 | Horizon `fee_account_muxed` wrong | fixed v2.6.0 | Field filled with the source account's details [Fact] | R9 (field-level golden files including fee-bump fixtures) | D50 |
| 10 | Horizon asset filter missed fee-bump inner ops | fixed 30.0.0 | Only TxV0 and Tx envelopes were scanned, so fee-bump transactions were dropped [Fact] | R9 (fixture matrix covering every envelope type) | D50 |
| 11 | Horizon state verifier ran on a failed DB check | fixed in #4523 | The verifier itself had a control-flow bug [Fact] | Test the verifier with deliberately corrupted state (mutation-style) [Inference] | D50 |
| 12 | graph-node POI inconsistency after retries | graph-node release (date not read) | Retries for non-deterministic errors did not clear the entity cache, so POIs became inconsistent [Snippet] | R13 (retries must be idempotent; commit cursor and data atomically) | D16, graph-node releases [Snippet] |
| 13 | Trino merge duplicates (Dune) | documented practice | NULL values in unique-key columns make merges fail silently and create duplicates [Fact] | R10 (unique plus not_null on natural keys of every table) | D13 |
| 14 | CEX snapshot depth cap (Binance) | documented | Levels beyond the 7500-level snapshot stay unknown until they change [Fact] | R4. Not an issue for `sdx`, which starts from the full bucket state [Inference] | D24 |
| 15 | OKX checksum removed | 2026-06-23 (prod) | A venue-provided integrity check was turned off; clients relying on it lose their check [Fact, mirror] | R7 (own book digest), R4 (own sequence continuity) | D26 |
| 16 | Galexie parallel backfills leaving holes | documented in v25.0.0 | "Misconfigured ranges, failed jobs, or manual intervention can leave holes" [Fact] | R4 (run `detect-gaps` or our own contiguity scan before indexing) | D43 |
| 17 | Uniswap v3 LP outcomes vs naive fee APR | May–Sep 2021 data | Fees about $199m against IL about $260m; 49.5% of LPs negative [Snippet] | R16 (report IL and LVR next to fees; out-of-sample checks) | D38, D39 |
| 18 | In-sample backtest validation | 2024 paper | Reward error "<1%" after tuning parameters to actual rewards; the authors note the volume model inflates volume [Fact] | R16 (hold-out validation against real positions) | D40 |
| 19 | Non-deterministic `eth_call` failures in subgraphs | 2021-02 | Timeouts and providers not returning 429 made subgraph failures depend on which node served them [Fact] | R13 (classify errors; retry only transient ones) | D16 |
| 20 | Horizon `verify-range` cannot compare `tx_meta` | current script | Core's unordered map makes `tx_meta` byte order vary between Core instances [Fact] | R8 (canonicalise, e.g. decode, sort and re-encode, before hashing; list exclusions) | D49 |

---

## 3. Recommended test pyramid for a TS + Rust chain-data monorepo

Levels go from cheapest and most frequent (top) to most expensive and least frequent (bottom).

**L0. Static and contract checks (every commit, < 1 min)**
- `tsc --noEmit` (strict), `eslint`/`biome`; `cargo clippy -D warnings`, `cargo fmt --check`, `cargo deny`.
- Regenerate types and JSON Schema (`schemars`, `ts-rs`) and fail on any diff (R18).
- `git diff --check`, as DefiLlama does before review [Fact, D2].

**L1. Unit tests (every commit)**
- TS: `vitest`. Rust: `cargo nextest`.
- Decoders: one test per XDR operation type and per Soroban event topic, plus fee-bump, muxed accounts, failed transactions, path-payment multi-hop and LP fills (Section 2, rows 9–10).

**L2. Property tests (every commit, bounded case count; nightly with large counts)**
- Tools: `proptest` (Rust; Orca uses it on its core math [Fact, D36]) and `fast-check` (TS).
- Properties: XDR encode/decode round-trip; tick to sqrt-price monotone and invertible within rounding; a swap never returns more than reserves; every rounding direction favours the pool (R3); stable-swap D never decreases after a fee-taking swap; book invariants hold after any valid generated change sequence (R7); backtest reads never pass ledger t (R16).

**L3. Differential tests against a reference (every PR on recorded fixtures; nightly live)**
- (a) Math vs venue: our Rust math against the venue's on-chain quote via `simulateTransaction` at a pinned ledger, recorded once. Exact match required (R1) [pattern from D35].
- (b) `sdx` vs Horizon: `/order_book` and `/trade_aggregations` at pinned ledgers (12/12 and 24/24 today). `/paths` is checked on properties, not equality.
- (c) TS vs Rust: the same golden vectors run through the wasm build and the native crate (R2).
- (d) Old vs new: the Horizon `verify-range` pattern [D49]. Same range, canonical sorted dumps, SHA-256 compare, then `diff`.
- (e) State vs archive: the checkpoint verifier against history-archive buckets [D47].

**L4. Replay and golden tests (every PR on small ranges; nightly on long ranges)**
- Content-addressed fixtures (SHA-256) with a manifest (network passphrase, ledger range, end hash, source, fetch date).
- Curated ranges: one per LedgerCloseMeta version (v0, v1, v2) [D45]; protocol-upgrade boundaries; ledgers after 38115806 for Horizon's slippage exclusion [D50]; a high-activity SDEX ledger; Blend liquidations; CL tick crossings.
- Golden outputs are regenerated only with an explicit `--update` flag and reviewed as findings [D51].
- Replay twice (cold, then resumed from the midpoint) and require byte-identical output [D11, D23].

**L5. Data-quality assertions on full runs (each batch or index build)**
- Hubble-style checks [D52]: ledger contiguity and hash chain; per-ledger tx/op counts reconcile with the header; no negative balances or supply; natural keys unique and not null [D13]; book never crossed, no zero levels [D28]; volume sanity (single-sided, plausible fee-to-volume ratio) [D1]. Known exceptions live in a seed file that is itself checked.

**L6. Live canary (scheduled, alert-only)**
- A cron job (reth runs its sync every 6h [D23]) replays the latest N ledgers from the public lake and compares with Horizon or RPC and venue quotes.
- Track lag: lake head vs RPC `latestLedger` vs our index, in the style of dYdX `track-lag` [D28].
- Run `detect-gaps` over the lake prefix we depend on [D43].
- Post the results; never auto-fix.

**CI mechanics**
- `pnpm` store cache via `actions/setup-node` `cache: 'pnpm'` [Fact, D5].
- `Swatinem/rust-cache` plus `sccache` [Fact, D23, D55].
- Run only affected packages (DefiLlama runs only changed adapters [D5]; Dune runs `state:modified` [D11]).
- A fixture size budget enforced in CI [Inference].
- The provenance block from R12 is written into every artifact, and CI checks that it is present [Inference].

---

## 4. Sources (all read 2026-11-28)

**DefiLlama**
- [D1] DefiLlama dimension-adapters, `AGENTS.md`: https://github.com/DefiLlama/dimension-adapters/blob/master/AGENTS.md
- [D2] dimension-adapters, `skills/adapter-author/references/validation.md`: https://github.com/DefiLlama/dimension-adapters/blob/master/skills/adapter-author/references/validation.md
- [D3] dimension-adapters, `dexs/AGENTS.md`: https://github.com/DefiLlama/dimension-adapters/blob/master/dexs/AGENTS.md
- [D4] dimension-adapters, `.coderabbit.yaml`: https://github.com/DefiLlama/dimension-adapters/blob/master/.coderabbit.yaml
- [D5] dimension-adapters, `.github/workflows/test-adapter.yml`: https://github.com/DefiLlama/dimension-adapters/blob/master/.github/workflows/test-adapter.yml
- [D6] dimension-adapters README: https://github.com/DefiLlama/dimension-adapters/blob/master/README.md
- [D7] DefiLlama-Adapters README and PR template: https://github.com/DefiLlama/DefiLlama-Adapters/blob/main/README.md ; https://github.com/DefiLlama/dimension-adapters/blob/master/pull_request_template.md
- [D8] DefiLlama docs, how to write an SDK adapter: https://docs.llama.fi/list-your-project/how-to-write-an-sdk-adapter
- [D9] DefiLlama docs, full text (first 100k chars read): https://docs.llama.fi/llms-full.txt
- [D10] The Block, "Aster's token drops 10% after DefiLlama head raises wash trading concerns", 2025-10-05: https://www.theblock.co/post/373458/asters-token-drops-10-after-defillama-head-raises-wash-trading-concerns-delists-perpetuals-data

**Dune**
- [D11] Dune Spellbook, `docs/ci_test/ci_test_overview.md`: https://github.com/duneanalytics/spellbook/blob/main/docs/ci_test/ci_test_overview.md
- [D12] Spellbook, `docs/seeds/seed_overview.md`: https://github.com/duneanalytics/spellbook/blob/main/docs/seeds/seed_overview.md
- [D13] Spellbook, `docs/tests/test_overview.md`: https://github.com/duneanalytics/spellbook/blob/main/docs/tests/test_overview.md

**The Graph and StreamingFast**
- [D14] The Graph glossary: https://thegraph.com/docs/en/resources/glossary/
- [D15] The Graph forum, "The Art of Data Verification in Web3", 2023-09-07: https://forum.thegraph.com/t/the-art-of-data-verification-in-web3-the-importance-of-data-inconsistencies-and-the-plan-to-fix-them/4509
- [D16] The Graph forum, "Are contract calls always deterministic?", 2021-02: https://forum.thegraph.com/t/are-contract-calls-always-deterministic/1216
- [D17] The Graph unit testing framework (Matchstick): http://thegraph.com/docs/en/subgraphs/tooling/unit-testing-framework/ ; https://github.com/LimeChain/matchstick
- [D18] Substreams reliability guarantees: https://docs.substreams.dev/reference-material/reliability-guarantees
- [D19] Firehose data storage: https://firehose.streamingfast.io/architecture/data-storage

**Ethereum clients and extraction**
- [D20] Paradigm cryo README: https://github.com/paradigmxyz/cryo
- [D21] ethereum/hive README: https://github.com/ethereum/hive
- [D22] reth `docs/repo/ci.md`: https://github.com/paradigmxyz/reth/blob/main/docs/repo/ci.md
- [D23] reth `.github/workflows/sync.yml` and `stage.yml`: https://github.com/paradigmxyz/reth/blob/main/.github/workflows/sync.yml

**Order books**
- [D24] Binance spot API docs (GitHub copy), "How to manage a local order book correctly": https://github.com/binance/binance-spot-api-docs/blob/master/web-socket-streams.md
- [D25] Kraken book checksum v2: https://docs.kraken.com/exchange/guides/websockets/book-checksum-v2 (NOT OPENED: DNS failure; content from search snippets)
- [D26] OKX order book checksum deprecation notice (third-party mirror signed "Team OKX"): https://okx-api.aperture.finance/sv/help/okx-order-book-channels-checksum-field-deprecation
- [D27] Hyperliquid node README: https://github.com/hyperliquid-dex/node
- [D28] dYdX v4 indexer roundtable tasks (`uncross-orderbook.ts`, `delete-zero-price-levels.ts`, `track-lag.ts`): https://github.com/dydxprotocol/v4-chain/tree/main/indexer/services/roundtable/src/tasks
- [D29] dYdX blog, "v4 Deep Dive: Indexer": https://www.dydx.xyz/blog/v4-deep-dive-indexer (NOT OPENED: search snippets only)
- [D30] zo-abi event queue source (Serum-style ring buffer): https://docs.rs/zo-abi/0.6.0/src/zo_abi/dex.rs.html (NOT OPENED: search snippets only)

**Incidents and AMM math**
- [D31] Trail of Bits, "Balancer hack analysis and guidance for the DeFi ecosystem", 2025-11-07: https://blog.trailofbits.com/2025/11/07/balancer-hack-analysis-and-guidance-for-the-defi-ecosystem/
- [D32] Balancer, "Nov 3 exploit post-mortem": https://medium.com/balancer-protocol/nov-3-exploit-post-mortem-51dcbeb6b020 (NOT OPENED: search snippets only)
- [D33] Vyper team post-mortem (HackMD): https://hackmd.io/@vyperlang/HJUgNMhs2
- [D34] BlockSec, KyberSwap incident analysis: https://blocksec.com/blog/kyberswap-incident-masterful-exploitation-of-rounding-errors-with-exceedingly-subtle-calculations (NOT OPENED: search snippets only)
- [D35] curve-math README: https://github.com/sunce86/curve-math (also https://docs.rs/crate/curve-math/latest)
- [D36] Orca Whirlpools monorepo (README, `ts-sdk/core/package.json`, `rust-sdk/core/Cargo.toml`): https://github.com/orca-so/whirlpools
- [D37] Uniswap v3-sdk issue #184: https://github.com/Uniswap/v3-sdk/issues/184 (NOT OPENED: search snippets only)

**LP backtesting**
- [D38] Loesch, Hindman, Richardson, Welch, "Impermanent Loss in Uniswap v3", arXiv 2111.09192: https://arxiv.org/abs/2111.09192 (abstract via search snippets; PDF not opened)
- [D39] Milionis, Moallemi, Roughgarden, Zhang, "Automated Market Making and Loss-Versus-Rebalancing", arXiv 2208.06046: https://arxiv.org/abs/2208.06046 (abstract via search snippets; not opened)
- [D40] "Backtesting Framework for Concentrated Liquidity Market Makers on Uniswap V3", arXiv 2410.09983: https://arxiv.org/html/2410.09983v1 (first 100k of 109k chars read)
- [D41] revert-backtester README: https://github.com/revert-finance/revert-backtester

**Stellar**
- [D42] Stellar docs, Galexie data lake storage format (SEP-54): https://developers.stellar.org/docs/data/indexers/build-your-own/galexie/data-lake-format
- [D43] Stellar docs, Galexie `detect-gaps`: https://developers.stellar.org/docs/data/indexers/build-your-own/galexie/admin_guide/running#detect-gaps-command
- [D44] Stellar docs, RPC data lake integration: https://developers.stellar.org/docs/data/apis/rpc/admin-guide/data-lake-integration
- [D45] Stellar docs, replay LedgerCloseMeta guide: https://developers.stellar.org/docs/build/guides/events/replay-ledger-close-meta
- [D46] Stellar docs, validator commands (`catchup` options): https://developers.stellar.org/docs/validators/admin-guide/commands
- [D47] stellar-horizon `internal/ingest/verify.go`: https://github.com/stellar/stellar-horizon/blob/master/internal/ingest/verify.go
- [D48] stellar-horizon `internal/ingest/TESTING.md`: https://github.com/stellar/stellar-horizon/blob/master/internal/ingest/TESTING.md
- [D49] stellar-horizon `docker/verify-range/README.md` and `start`: https://github.com/stellar/stellar-horizon/tree/master/docker/verify-range
- [D50] stellar-horizon `CHANGELOG.md`: https://github.com/stellar/stellar-horizon/blob/master/CHANGELOG.md
- [D51] stellar-etl `DEVELOPING.md`: https://github.com/stellar/stellar-etl/blob/master/DEVELOPING.md
- [D52] stellar-dbt-public `tests/` and `packages.yml`: https://github.com/stellar/stellar-dbt-public/tree/master/tests
- [D53] Stellar docs, Hubble stellar-etl architecture: https://developers.stellar.org/docs/data/analytics/hubble/developer-guide/source-system-ingestion/architecture

**Monorepo and CI tooling**
- [D54] ts-rs https://github.com/Aleph-Alpha/ts-rs ; typeshare https://github.com/1Password/typeshare ; schemars https://github.com/GREsau/schemars
- [D55] Swatinem/rust-cache README: https://github.com/Swatinem/rust-cache
- [D59] stellar-horizon `internal/scripts/check_release_hash/README.md`: https://github.com/stellar/stellar-horizon/tree/master/internal/scripts/check_release_hash

**Could not open, or did not research**
- Could not open: docs.kraken.com, docs.cdp.coinbase.com, developers.binance.com (DNS failures; Binance's GitHub copy used instead); Foundry differential-testing page (404); Zellic Aqua report (403); Zelos/Demeter Medium post (403).
- Search summaries only: Balancer post-mortem; BlockSec KyberSwap analysis; dYdX blog; zo-abi source; Uniswap v3-sdk issue #184; arXiv 2111.09192 and 2208.06046 abstracts; graph-node release notes; The Graph arbitration posts (GDR #47, #53); PoiPal.
- Not researched for lack of time: Erigon staged-sync docs; Injective exchange indexer; OpenBook v2 `event_heap`; Coinbase level2 sequence rules; Osmosis CL; Gamma, Arrakis and Panoptic methodology; the Uniswap Labs LVR blog.
