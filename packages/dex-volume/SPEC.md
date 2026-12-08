# SPEC: defillama-adapters

Normative for this project. Facts carry trust tags: [P] primary source read, [S] secondary, [V] verified by running code here, [I] inference, [E] estimate, [U] unverified. All dated 2026-11-03 unless stated.

## 1. Upstream interface (read through the GitHub API only)

Repository `DefiLlama/dimension-adapters`, branch `master`, commit `c0bbb1a8a1fb5d1342d9d499daeb960d7f277ce9` (committed 2026-11-03T17:25:11Z). Read with `gh api repos/DefiLlama/dimension-adapters/contents/<path>?ref=c0bbb1a8...`. Nothing was cloned, installed or run.

| Upstream path | What we took from it |
|---|---|
| `adapters/types.ts` | `FetchOptions` fields `createBalances, chain, startTimestamp, endTimestamp, fromTimestamp, toTimestamp, startOfDay, dateString` (plus block/log helpers we do not use); `SimpleAdapter` keys `version, pullHourly, fetch, chains, start, dependencies, isExpensiveAdapter, doublecounted, methodology`; `Dependencies.DUNE = 'dune'`; `FetchResultVolume.dailyVolume` [P] |
| `AGENTS.md` | Fetch takes one `options` argument; v2 is required for new adapters unless Dune or daily-only API; every v2 sets `pullHourly`; Dune adapters are `version: 1`; windows are half-open `>= start AND < end`; missing data must throw, never store 0; `methodology` keys are display names (`Volume`); no new npm dependencies; never edit `package.json`, lockfiles, `adapters/types.ts`; PR body names website, X, docs and pre-answers review questions [P] |
| `dexs/AGENTS.md` | Volume is one side per swap, gross of fees; swaps only; protocol's own actions (mint/redeem) are never volume; per-hop rows double count for aggregators; `doublecounted` for front-ends/aggregators over tracked venues; no volume breakdown labels [P] |
| `skills/adapter-author/references/validation.md` | Upstream test command `pnpm test dexs <slug> <YYYY-MM-DD>` (date = END of window); stop at ready-to-open [P] |
| `pull_request_template.md` | Listing form fields (used in `drafts/pr/*.md`) [P] |
| `helpers/chains.ts` | `STELLAR = "stellar"` [P] |
| `helpers/coreAssets.json` → `stellar` | `XLM CAS3J7GY…OWMA`, `USDC CCW67TSZ…MI75`, `EURC CDTKPWPL…BQLV` (Stellar Asset Contract ids) [P]; equal to the SAC ids we derive from `native`, `USDC:GA5ZSEJY…KZVN`, `EURC:GDHU6WRG…NPP2` with `@stellar/stellar-sdk` [V: test/classic.test.ts] |
| `helpers/prices.ts` | `addOneToken`: count the core-asset side of a swap [P] |
| `helpers/getBlock.ts` | `stellar` is in `blacklistedChains`, so `options.getFromBlock()` gives no Stellar ledger; adapters resolve time→ledger themselves [P] |
| `dexs/soroswap/index.ts`, `aggregators/soroswap-aggregator/index.ts` | Accepted Soroban pattern: Dune `stellar.history_contract_events`, `version: 1`, dedupe on `contract_event_xdr`, regex on `data_decoded`, `dailyVolume.add(<C… token>, <base units>)` [P] |
| `fees/stellar/index.ts` | Dune `stellar.history_transactions` for chain fees [P] |
| `dexs/Scopuly/index.ts`, `dexs/stellarx/index.ts` | Front-end APIs reporting classic-pool volume (Scopuly `doublecounted: true`) [P] |
| `factory/deadAdapters.json` | `dexs/lumenswap` (Stellar) is dead [P] |

No Stellar-specific helper exists upstream for Horizon or Soroban RPC (code search `horizon.stellar.org` → `fees/ondo.ts` only; `path:helpers stellar` → chains, getBlock, coreAssets, an aggregator list) [P]. The drafts add `helpers/stellar.ts`.

Repository `DefiLlama/DefiLlama-Adapters` (TVL), branch `main`, commit `16f1fe4adf85fe6e5ec9d6703b60edd604bca6b5` (2026-11-03T19:44:53Z): `projects/stellar-dex` and `projects/stellar-amm` read a DefiLlama-run GCS file (`defillama-stellar-tvl/stellar-tvl-raw.json`); `projects/sushi-stellar` lists pools from factory `pool_created` events on Stellar Expert and reads balances with `callSoroban`; `projects/phoenix-hub` reads `stats.phoenix-hub.io/api/tvl` [P].

## 2. Local harness contract (`src/harness/`)

- `FetchOptions` (subset above). `makeOptions(chain, start, end)` sets `fromTimestamp = startTimestamp`, `toTimestamp = endTimestamp`, `startOfDay = start - start % 86400`, `dateString` = UTC date of `startOfDay`. Windows are half-open `[start, end)`; `end > start` is required.
- `Balances.add(token, amount)`: `token` is a Stellar contract id (`C…`), `amount` integer base units (bigint/decimal string); zero adds are ignored. `getBalances()` returns `{ "stellar:<token>": "<amount>" }`, keys sorted. `addUSDValue` exists for parity.
- `SimpleAdapter` adds `slug` (upstream folder name) and `sources` (for provenance). `fetch(options, ctx)` receives a `HarnessContext` `{ http, horizonUrl, rpcUrl, stellarExpertUrl }` in place of upstream's global `fetchURL`.
- `runAdapter`: a `version: 1` adapter must get exactly one UTC day; v2 takes any window.
- Result: `dailyVolume` + local-only `diagnostics` (counts, ledger range). Diagnostics never appear in drafts.
- `localUsd` (CLI and fixtures): USDC = 1; XLM and EURC = VWAP against USDC over the same window from Horizon `/trade_aggregations` (1 h buckets if hour-aligned, else 1 min). It is a measurement aid; DefiLlama prices server-side.

## 3. HTTP and fixtures

- `HttpClient` (`src/net/http.ts`): read-only GET and JSON-RPC POST; one request at a time, ≥ 550 ms apart by default (`--interval-ms` raises it); retries 429/5xx/network errors with exponential backoff; 4xx other than 429 fail.
- Cache key = sha256 of `METHOD URL\nBODY`. Entry = gzip JSON `{ request, fetchedAt, status, body }` at `<cacheDir>/<k[0:2]>/<k>.json.gz`. `offline` mode throws `CacheMiss` instead of fetching.
- Fixture set = `fixtures/<set>/{http/, expected.json, provenance.json}`; `provenance.json` holds capture time, exact command, endpoints, ledger ranges, live request count.

## 4. Adapters

All count **one side per swap/trade, the core-asset side, preferring USDC > EURC > XLM**; trades with no core asset are not counted (diagnostic `*NoCoreAsset`). Version 2, `pullHourly: true`, chain `stellar`.

| Slug | Source (local) | Unit of volume | Exclusions | Upstream draft |
|---|---|---|---|---|
| `stellar-dex` | Horizon `/trades?trade_type=orderbook`, cursor `ledger<<32`, paged to the first record with ledger ≥ `toLedger`; `[fromLedger,toLedger)` from `/ledgers/{seq}` search (first ledger closing ≥ t) | core leg of each crossed offer (path payments count per hop crossed) | issuer trades (an issuer of either asset is `base_account`/`counter_account`) | same logic, Horizon, v2 |
| `stellar-amm` | same, `trade_type=liquidity_pool` | core leg of each pool trade | issuer trades | same logic, Horizon, v2 |
| `sushi-stellar` | pools = factory `CD3KRKGD…GLYF` `pool_created` events (Stellar Expert, else registry fallback below); swaps = RPC `getEvents`, topic `[Symbol("swap")]`, 5 filters × 5 pool ids per call | `abs(amount0|amount1)` of the core token | swaps in failed calls | Dune `history_contract_events`, v1 |
| `phoenix-defi-hub` | pools = factory `CB4SVAWJ…CKMI` `("create","liquidity_pool")` events; swaps = RPC `getEvents`, String topics `("swap", sell_token|offer_amount|buy_token|return_amount)`, re-assembled per (tx, pool) run | sold side: `offer_amount`; bought side: `return_amount` (net of fee) | incomplete runs throw | Dune `history_contract_events`, v1 |
| `stellarbroker` | none (throws `NotAvailable("DLA-007")`) | - | - | none |

Failure rules (from upstream): a window whose end is not yet ingested throws (Horizon short page before `toLedger`); an RPC window older than the provider's retention throws; undecodable events throw. Never return 0 for missing data.

`start` dates: Sushi `2026-03-03` and Phoenix `2024-05-07` are the first factory events [V]. SDEX/AMM `2025-09-19` is the first full day inside the public Horizon history, which is rolling: `history_elder_ledger` was 58982401 and then 58983841 within the same session on 2026-11-03, ledger 58983841 closed 2025-09-18T10:47:27Z, older ledgers return `410 Gone` [V: Horizon root and /ledgers]. It is not the protocol start, and it moves forward about one day per day; DLA-016 decides between Horizon and Dune (`stellar.history_trades`) for history.

Pool discovery fallback (DLA-019, 2026-11-08) [V: test/registry.test.ts, fixture `day-2026-11-07-soroban`]: `factoryEvents` tries Stellar Expert first. On HTTP 401/402/403 from it, or an offline cache miss for it, it reads `fixtures/pool-registry/<factory>.json` (events recorded from Stellar Expert on 2026-11-03, kept only up to `coveredThroughLedger` by the ledger in each event id's TOID) and adds `getEvents` on the factory contract for ledgers `coveredThroughLedger+1 .. toLedger`. If RPC retention starts after `coveredThroughLedger+1` it throws. When the fallback is used the run's diagnostics carry `poolSource: "registry-snapshot+rpc"` (or `"registry-snapshot"`); runs served by Stellar Expert carry no such field, so older fixtures are unchanged. `node scripts/pool-registry-snapshot.ts [set]` rebuilds the snapshot from a fixture set's recorded responses (offline).

## 5. CLI

```
node src/cli.ts list
node src/cli.ts run <slug> --start <t> --end <t> [--offline] [--cache <dir>] [--interval-ms <n>]
node src/cli.ts capture <set> --start <t> --end <t> <slug...>
node src/cli.ts crosscheck-xlm-usdc
```
`<t>`: `YYYY-MM-DD`, ISO timestamp, or unix seconds. Output: JSON on stdout.
