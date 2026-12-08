# Prior art: defillama-adapters (DLA-001)

Searched 2026-11-03 (UTC 20:00-20:30), read-only, `gh api` REST with 7-8 s sleeps between search calls and 2 s between content calls. Raw outputs: `prior-art-raw/search_issues_2026-11-03.txt`, `search_code_2026-11-03.txt`, `search_repos_2026-11-03.txt`, `search_sources_2026-11-03.txt`. Upstream heads read: `DefiLlama/dimension-adapters` master `c0bbb1a8` (committed 2026-11-03T17:25Z), `DefiLlama/DefiLlama-Adapters` main `16f1fe4a` (2026-11-03T19:44Z). Neither repo reports a licence through the API (`license: null`).

## Verdict

**Not a stop.** No existing or pending upstream volume adapter for Stellar DEX (SDEX), Stellar AMM, Sushi Stellar or Phoenix DeFi Hub. All four keep their slot. StellarBroker is dropped for a different reason (no public data source, DLA-007), not because of upstream work.

Two overlaps narrow the scope (details below): `dexs/Scopuly` and `dexs/stellarx` already report volume that is a subset of Stellar AMM volume through front-end APIs, so the Stellar AMM PR must say so. Wording rule (G-NOVELTY): do not call any of these "first"; say "no volume adapter existed in dimension-adapters at c0bbb1a".

## Per protocol

| Protocol (DefiLlama slug) | Existing dimension adapter? | Open/closed PRs or issues | Verdict |
|---|---|---|---|
| Stellar DEX (`stellar-dex`, TVL $14.5M) | No `dexs/stellar-dex`, no file mentioning SDEX/Horizon trades. Code search `horizon.stellar.org` → only `fees/ondo.ts`; `stellar.history_trades` → 0; `trade_aggregations` → 0 | `sdex` → 1 unrelated (SmarDex #382). `"stellar dex"` / `"stellar-dex"` → 10 hits, all other protocols (LumAgg, Soroswap, Scopuly, LumenSwap 2022). TVL repo: #18547, #18680, #18686 (TVL refactors only) | **Keep** |
| Stellar AMM (`stellar-amm`, TVL $8.3M) | No `dexs/stellar-amm`. **Overlap:** `dexs/Scopuly` (Scopuly API `liquidity_pools_volume`, `doublecounted: true // stellar dex`) and `dexs/stellarx` (StellarX AMM API `30d-statistic`) report classic-pool volume as seen by those front-ends. StellarX has no protocol listing in `api.llama.fi/protocols` (2026-11-03). | `"stellar amm"` → 1 hit (Soroswap #7177). TVL: #18878 "Create stellar dex and amm adapters" (TVL) | **Keep, narrowed**: the protocol-level listing; PR text must name Scopuly/StellarX and say they are front-ends over the same pools |
| Sushi Stellar (`sushi-stellar`, TVL $15.6M, parent Sushi) | No Stellar entry in `dexs/sushiswap-v3.ts` family or `factory/uniV3.ts` (code search `CHAIN.STELLAR` lists 31 files, none Sushi) | `sushi stellar`, `"sushi-stellar"` → 0 relevant in dimension-adapters. TVL: #18871, #18950, #21956 (TVL only) | **Keep** |
| Phoenix DeFi Hub (`phoenix-defi-hub`, TVL $0.05M) | `dexs/phoenix` and `dexs/phoenix-trade` exist but are **Solana** Phoenix (Allium `solana.dex.trades`; perp API). Nothing for the Stellar hub | `phoenix-hub`, `"phoenix defi hub"`, `phoenix stellar` → 0 relevant. TVL: #11047, #13867, issue #14385; #18952 (closed unmerged, Soroban factory walk for TVL) | **Keep** (low volume: see RISKS R4) |
| StellarBroker (unlisted) | none | `stellarbroker`, `"stellar broker"` → 0 in both repos | **Skip**: no public data source (SOURCES.md S9) |
| Zenex, Hoops, Orbit CDP (unlisted) | none | `zenex` → 1 unrelated (Reflect Tranches #20727); `hoops`, `"orbit cdp"` → 0 | Out of scope for this version (not DEX-volume adapters) |

Open items touching Stellar on 2026-11-03: dimension-adapters issue #10058 (Defa volume dispute) and #9572 (HoudiniSwap chains); DefiLlama-Adapters #21995 (Templar Precept TVL, opened 2026-11-03) and issue #17760. None concern the four venues.

`factory/deadAdapters.json` holds `dexs/lumenswap` (Stellar, dead). Not a conflict.

## Other implementations of the same measurement

| Where | What | Relevance |
|---|---|---|
| Stellar Expert ledger-stats API | Daily `trades` and `volume` for the whole network | Used as the independent cross-check (TESTING.md) |
| Horizon `/trade_aggregations` | Per-pair OHLCV buckets | Second check; not a whole-venue volume |
| Dune `stellar.history_trades` (Hubble) | Raw trades with `trade_type` 1 = order book, 2 = liquidity pool | Alternative SDEX/AMM source given in the PR text; no curated Spellbook model (C1 note, 2026-11-03) |
| `paltalabs/stellar-defi-dune-dashboard` (SCF #35) | Dune dashboards | Dashboards, not DefiLlama adapters |
| `Lum-Agg/stellar-dex-agg` `crates/dex-adapters/src/sushi.rs` | Sushi pool quoting for an aggregator | Not volume |
| GitHub repos created since 2026-01-01 matching `defillama stellar`, `defillama soroban`, `stellar dex volume`, `sdex volume`, `stellarbroker`, `sushi stellar` | 0 relevant (dashboards `soroban-defi-analytics` x3, `daloy`, `StellarHydra`) | No competing adapter work found |

## What this search could not see

- Private forks or unpushed branches of protocol teams preparing their own adapters.
- PRs whose title and body never mention Stellar or the protocol name (GitHub issue search covers title and body only).
- Code search covers default branches only.
