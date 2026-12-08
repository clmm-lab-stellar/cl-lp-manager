# Testing: defillama-adapters

## 1. Commands

```
pnpm lint                         # SPDX headers, ticket ids, fixture provenance
pnpm typecheck                    # tsc --noEmit (strict, noUncheckedIndexedAccess)
npx tsc -p drafts/tsconfig.json   # upstream-shaped drafts + local shims
pnpm test                         # node --test test/*.test.ts, fully offline
```

`pnpm test` never touches the network: fixture and draft tests use `HttpClient` in `offline` mode and assert `liveRequests === 0`; a missing cache entry throws `CacheMiss`.

## 2. Test files

| File | What it covers |
|---|---|
| `test/classic.test.ts` | amount parsing, paging-token ↔ ledger, one-leg rule (USDC > EURC > XLM), issuer rule, ledger search on seeded `/ledgers`, exact `[fromLedger,toLedger)` paging, throw when Horizon ends before the window does |
| `test/soroban.test.ts` | Symbol vs String topic encodings, Sushi `pool_created` decode on a real event body, Sushi signed amounts, Phoenix per-field re-assembly (two swaps in one tx; incomplete run throws), factory decoders |
| `test/harness.test.ts` | `makeOptions` fields, v1 one-day rule, adapter metadata, Balances, USD valuation, offline mode |
| `test/fixtures.test.ts` | every `fixtures/<set>/expected.json` is reproduced exactly offline (balances, diagnostics, local USD) |
| `test/registry.test.ts` | DLA-019 pool discovery fallback: which errors fall back (401/402/403, offline miss), event-id ledger parsing, snapshot-only, snapshot + RPC delta (failed calls dropped, no duplicates past the coverage bound), no snapshot throws, Stellar Expert still preferred when it answers |
| `test/classify-web.test.ts` | DLA-022 the dashboard's browser classifier equals `addTrade` (outcome, core leg, amount) on all 42,800 trade records of `hour-2026-11-02T12` |
| `test/demo-data.test.ts` | DLA-021 `web/src/data/demo.json` is deterministic, current, and every figure points at a committed provenance file and a ledger range |
| `test/drafts.test.ts` | Horizon drafts (`drafts/upstream/dexs/stellar-{dex,amm}`) run through shims on the fixtures and equal the local adapters; Dune drafts load, are `version: 1` + `dependencies: ["dune"]`, and refuse to run |

## 3. Fixtures

| Set | Window (UTC) | Adapters | Captured | Size |
|---|---|---|---|---|
| `hour-2026-11-02T12` | 2026-11-02 12:00-13:00 (ledgers 65267004-65267723) | stellar-dex, stellar-amm, sushi-stellar, phoenix-defi-hub | 2026-11-03 | 2.6 MB |
| `soroban-2026-11-03T15-17` | 2026-11-03 15:00-17:00 (ledgers 65286393-65287832) | phoenix-defi-hub, sushi-stellar | 2026-11-03T21:59Z | 100 KB |
| `crosscheck-xlm-usdc-2026-11-03T2215` | summary only (§4) | - | 2026-11-03T22:15Z | 8 KB |
| `day-2026-11-07-soroban` | 2026-11-07 00:00 to 2026-11-08 00:00 (ledgers 65344712-65361991) | sushi-stellar, phoenix-defi-hub | 2026-11-08T08:52Z (130 live requests) | 548 KB |
| `hour-2026-11-07T12` | 2026-11-07 12:00-13:00 (ledgers 65353352-65354071) | stellar-dex, stellar-amm, sushi-stellar, phoenix-defi-hub | 2026-11-08T08:55Z (610 live requests) | 6.6 MB |
| `pool-registry` | Stellar Expert factory events recorded 2026-11-03, covering ledgers <= 65287832 (DLA-019) | (pool discovery fallback) | derived offline by `scripts/pool-registry-snapshot.ts` | 64 KB |

Both 2026-11-07 sets were captured through the pool registry fallback: Stellar Expert answered HTTP 402 for contract events on 2026-11-08 (`.cache/capture-2026-11-08.log`), so Soroban pools came from the snapshot plus RPC factory events (Sushi: 68 pools, up from 64 on 2026-11-02). Their diagnostics carry `poolSource: "registry-snapshot+rpc"`. Capture flag `--interval-ms 1100` was used (not recorded in the provenance `script` line, which only lists the window and slugs).

Capture a new set (live, read-only):

```
node src/cli.ts capture <set> --start <t> --end <t> --interval-ms 1100 <slug...>
```
It writes `fixtures/<set>/http/` (one gzip JSON per request: request, fetch time, status, body), `expected.json` (the run's output) and `provenance.json` (command, endpoints, ledger ranges, live request count). Soroban windows must be inside RPC retention (~7 days). Keep sets small: one hour of Stellar AMM is ~196 Horizon pages.

Measured results in the fixtures (local USD: USDC = 1, XLM/EURC VWAP vs USDC from Horizon) [V]:

| Window | Venue | Trades/swaps | Counted | Not counted | Local USD |
|---|---|---|---|---|---|
| 11-02 12:00-13:00 | stellar-dex | 3,533 | 3,256 | 207 no core asset, 70 issuer | $24,927 |
| 11-02 12:00-13:00 | stellar-amm | 39,188 | 2,671 | 36,517 no core asset | $6,990 |
| 11-02 12:00-13:00 | sushi-stellar (64 pools) | 7 | 7 | 0 | $1,439 |
| 11-02 12:00-13:00 | phoenix-defi-hub (14 pools) | 0 | 0 | 0 | $0 |
| 11-03 15:00-17:00 | sushi-stellar | 45 | 45 | 0 | $7,031 |
| 11-03 15:00-17:00 | phoenix-defi-hub | 5 | 5 | 0 | $12.67 |
| 11-07 full UTC day | sushi-stellar (68 pools) | 245 | 240 | 5 no core asset | $22,432.61 |
| 11-07 full UTC day | phoenix-defi-hub (14 pools) | 38 | 38 | 0 | $62.39 |
| 11-07 12:00-13:00 | stellar-dex | 10,111 | 8,599 | 533 no core asset, 979 issuer | $20,470.99 |
| 11-07 12:00-13:00 | stellar-amm | 93,776 | 43,699 | 49,761 no core asset, 316 issuer | $5,471.15 |
| 11-07 12:00-13:00 | sushi-stellar | 14 | 14 | 0 | $1,802.70 |
| 11-07 12:00-13:00 | phoenix-defi-hub | 3 | 3 | 0 | $5.61 |

Request cost grew: the 2026-11-07 AMM hour took 469 Horizon pages (93,776 trades) against 196 pages on 2026-11-02 (RISKS R3). XLM VWAP 2026-11-07 12:00-13:00: $0.15215; full day: $0.15207.

The 70 issuer trades excluded from the SDEX hour carried $3.26M on the USDC side (the USDC issuer account trading 1:1 against `USDCAllow`, issued by another account; what that asset is: [U]); before the issuer rule the hour read $3.29M. XLM VWAP in that hour: $0.16785.

## 4. Cross-check (DLA-011)

Pipeline under test: ledger-range search + Horizon `/trades` paging + amount parsing (the code every classic adapter uses). Pair: XLM/USDC, the busiest SDEX pair. Window: 24 h ending 2026-11-03T22:15:00Z (ledgers 65274333-65291612), against a Stellar Expert market snapshot taken at 22:15:43Z. Command: `node src/cli.ts crosscheck-xlm-usdc`. Output: `fixtures/crosscheck-xlm-usdc-2026-11-03T2215/summary.json`.

| Comparison | Ours | Theirs | Diff |
|---|---|---|---|
| trades, order book + pools vs Horizon `/trade_aggregations` (1-min buckets) | 46,640 | 46,640 | 0.00% |
| USDC volume, order book + pools vs Horizon aggregations | 617,795.68 | 617,795.68 | 0.00% |
| trades, order book + pools vs Stellar Expert `trades24h` | 46,640 | 47,211 | -1.21% |
| XLM volume vs Stellar Expert `base_volume24h` | 3,778,149.5 | 4,059,372.5 | -6.93% |
| USDC volume vs Stellar Expert `counter_volume24h` | 617,795.7 | 663,759.7 | -6.92% |
| trades, order book only vs Stellar Expert | 45,308 | 47,211 | -4.03% |

Findings:
- Our `/trades` paging reproduces Horizon's own aggregation table exactly, and that table **includes liquidity-pool trades** (order book only is -2.86% of trades, -21.4% of USDC volume) [V].
- Stellar Expert reports 1.2% more trades and 6.9% more volume for its "24h". Not explained yet [U]. Candidates: a longer or hour-aligned window on Stellar Expert's side, or Soroban AMM XLM/USDC swaps included in its market stats. A check of shifted windows (scratch script) died in the session restart before printing; it is DLA-017. Until then, the independent agreement is "within 1.2% on trade count, within 7% on volume".
- Whole-venue daily totals were not cross-checked: one UTC day of AMM trades is thousands of Horizon pages (~4,700 at the 2026-11-02 rate [E]; 469 pages for the 2026-11-07 12:00 hour alone, about 11,000/day at that rate [E]), and the attempt was stopped.

## 5. Not tested

- Upstream's own test runner and type-check (we may not run DefiLlama code).
- Any Dune query (DLA-010).
- Days other than the windows above (DLA-014); full UTC days for SDEX and AMM (request cost).
- The dashboard's live sample is not covered by an automated test (it needs the network). It was exercised once in headless Chrome on 2026-11-08 09:16 UTC (`node web/scripts/screenshot.mjs <dir> 1440 dark /live "Read now"`): two Horizon GETs, latest ledger 65,368,670, 200 order-book trades (195 counted, 4 no core leg, 1 issuer) and 200 pool trades (65 counted, 123 no core leg, 12 issuer) [V]. Its classifier is covered by `test/classify-web.test.ts`.

## 6. Dashboard checks (`web/`)

```
pnpm demo:data && cd web && pnpm install --frozen-lockfile && pnpm build   # tsc --noEmit (strict) + vite build
node scripts/screenshot.mjs <dir> 1440 light ; node scripts/screenshot.mjs <dir> 375 light ; ... dark
```
The screenshot script reports the document width and names any element that overflows the viewport. Checked 2026-11-08: all four views at 1440 px light and dark and at 375 px light, no horizontal overflow (after making `GateBadge` `relative`, see README).
