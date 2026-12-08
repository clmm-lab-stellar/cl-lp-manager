# Tasks: defillama-adapters

Status values: `TODO`, `IN-PROGRESS (date)`, `DONE (date): note`, `BLOCKED(<gate or reason>)`.

| Id | Title | Deps | Acceptance | Status |
|---|---|---|---|---|
| DLA-001 | Prior-art re-check (rule 1) | - | PRIOR-ART.md with dated searches of both DefiLlama repos (PRs, issues, files) and new GitHub repos; per-protocol keep/drop | DONE (2026-11-03): no existing or pending volume adapter for the four venues; Scopuly/StellarX overlap noted for AMM |
| DLA-002 | Read upstream adapter interface via GitHub API | DLA-001 | SPEC.md §1 lists upstream paths, commit, the FetchOptions fields used, rules that shape the drafts | DONE (2026-11-03): dimension-adapters c0bbb1a8 |
| DLA-003 | Local harness: polite cache-first HTTP, FetchOptions/Balances mimic, runner, CLI | DLA-002 | `node src/cli.ts run <slug> --start --end` works live and `--offline`; ≤ 2 req/s; responses cached with request + fetch time | DONE (2026-11-03) |
| DLA-004 | SDEX order-book volume adapter (Horizon `/trades?trade_type=orderbook`) | DLA-003 | Exact ledger range for a window; one leg per trade; issuer trades excluded; unit + fixture tests | DONE (2026-11-03) |
| DLA-005 | Stellar AMM volume adapter (Horizon `trade_type=liquidity_pool`) | DLA-004 | As DLA-004 | DONE (2026-11-03) |
| DLA-006 | Sushi Stellar V3 adapter (factory via Stellar Expert, swaps via RPC getEvents) | DLA-003 | Factory source recorded; swap decoding unit-tested on real XDR shape; fixture test | DONE (2026-11-03) |
| DLA-007 | StellarBroker: find a public data source or document and skip | DLA-001 | Either an adapter or a written reason with evidence | DONE (2026-11-03): skipped; router emits no events, no address or stats endpoint published (src/adapters/stellarBroker.ts) |
| DLA-008 | Phoenix DeFi Hub adapter (factory events, per-field swap events) | DLA-006 | Swap re-assembly unit-tested incl. two swaps in one tx and incomplete runs | DONE (2026-11-03) |
| DLA-009 | Capture fixtures with provenance and replay offline in tests | DLA-004..008 | `fixtures/<set>/{http,expected.json,provenance.json}`; `pnpm test` offline | DONE (2026-11-03): set hour-2026-11-02T12 |
| DLA-010 | Validate the Dune SQL in the Sushi/Phoenix drafts (and the SDEX/AMM Dune alternative) on Dune | DLA-012 | Each query run for 3 random days; results within 1% of the RPC-based local numbers on overlapping days | BLOCKED(no Dune account; agents may not sign up. User runs it) |
| DLA-011 | Cross-check the classic-trade pipeline against an independent source | DLA-004 | summary + comparison table in TESTING.md | DONE (2026-11-03): XLM/USDC 24 h equals Horizon aggregations exactly; Stellar Expert +1.2% trades / +6.9% volume, gap open in DLA-017. Whole-day whole-venue check dropped (thousands of Horizon pages per day for AMM, [E]) |
| DLA-012 | Upstream-shaped drafts + PR descriptions in `drafts/` | DLA-004..008 | Horizon drafts run on fixtures through local shims and equal the local adapters; Dune drafts type-check | DONE (2026-11-03) |
| DLA-013 | Wash/self-trade review of the counted SDEX/AMM pairs (bot-dominated pairs such as SHX/XLM) | DLA-011 | Written per-pair evidence; a filter only where evidence supports it (upstream rule: surgical, keep heuristics out of PR text) | TODO |
| DLA-014 | Multi-day sample (7 random days) for all four venues; daily USD table | DLA-009 | Table in TESTING.md; flags days that throw | TODO |
| DLA-015 | Fee dimensions (Stellar AMM 0.30% protocol fee; Sushi fee tiers from pool_created `fee`; Phoenix pool config) | DLA-014 | Separate `fees/` drafts with breakdown labels per upstream fees/AGENTS.md | TODO |
| DLA-016 | Confirm the earliest date the public Horizon serves for `start` and decide history backfill (Horizon vs Dune) | DLA-010 | `start` in drafts justified by a probe | TODO |
| DLA-017 | Explain the Stellar Expert gap (+1.2% trades, +6.9% volume on XLM/USDC 24 h): window alignment vs Soroban swaps included | DLA-011 | Shifted-window comparison or a source quote that explains it | TODO (first attempt died in the 2026-11-03 session restart) |
| DLA-018 | Revisit StellarBroker if the team publishes a router address, events or a stats API | DLA-007 | New source recorded in SOURCES.md | TODO |
| DLA-019 | Pool discovery without Stellar Expert: committed factory-event snapshot + RPC getEvents delta, used when Stellar Expert refuses (HTTP 402 since 2026-11-08) | DLA-006, DLA-008 | Sushi/Phoenix run live again; fallback unit-tested; throws when the snapshot is older than RPC retention | DONE (2026-11-08): `factoryEvents` fallback + `fixtures/pool-registry/` + `scripts/pool-registry-snapshot.ts`; 7 tests; live runs work again until the snapshot leaves RPC retention (DLA-025) |
| DLA-020 | Capture 2026-11-07 windows (Sushi + Phoenix full UTC day; one hour for all four venues) | DLA-019 | Fixture sets with provenance replay offline | DONE (2026-11-08): `day-2026-11-07-soroban` (Sushi $22,432.61, Phoenix $62.39) and `hour-2026-11-07T12` (all four venues), both via the fallback; replay offline |
| DLA-021 | `pnpm demo:data`: dashboard data file built only from committed fixtures, with provenance | DLA-009 | Deterministic output; every figure carries its source; test | DONE (2026-11-08): `scripts/demo-data.ts`, `test/demo-data.test.ts` |
| DLA-022 | Browser classifier for the live sample, equal to `addTrade` | DLA-004 | Test: same outcome and core leg as `addTrade` on every trade of the 2026-11-02 fixture | DONE (2026-11-08): `web/src/lib/classify.ts` equals `addTrade` on 42,800 recorded trades; exercised live once (TESTING.md §5) |
| DLA-023 | Investor demo surface `web/` (Vite + React + Tailwind v4, kit design) | DLA-021, DLA-022 | `pnpm build` offline; both themes; 375 px; table view on every chart; gates visible | DONE (2026-11-08): four views, both themes, 375 px checked; builds offline |
| DLA-024 | MVP docs: DEMO.md, PITCH.md, DEPLOY.md; README status | DLA-023 | Commands run from a clean checkout; only measured numbers | DONE (2026-11-08) |
| DLA-025 | Refresh the pool registry snapshot from a full-history source (Stellar Expert if it reopens, or a Dune/Hubble export the user runs) before the RPC delta passes retention (~2026-11-10) | DLA-019 | New snapshot with provenance; fallback runs live again | TODO |
| DLA-026 | Audit fixes: unverified `USDCAllow` claim removed, page-count estimate restated, hero scope footnote, chip "captured" prefix, mobile table hint, favicon | DLA-023 | Text re-checked on built page; 375 px and 1440 px no overflow | DONE (2026-11-08): screenshots in `docs/screenshots/fix/` |

## Cross-project requests

- `sdex-orderbook` (project #5) rebuilds SDEX trades from ledger data. When it exists, its per-day trade totals are a third cross-check for DLA-011/DLA-014. No change requested.
