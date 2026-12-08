# defillama-adapters (#14, ticket prefix DLA)

> Since 2026-12-08 this is a package of [cl-lp-manager](../../README.md). Tests today: 53, run by the root `bash scripts/check.sh` (also in CI on every push). The status table below is from 2026-11-08 unless a row says otherwise.

Stellar DEX volume measurement shaped as DefiLlama dimension adapters: a local harness that mimics the upstream `FetchOptions → dailyVolume` interface, adapters for Stellar DEX (SDEX), Stellar AMM, Sushi Stellar (V3) and Phoenix DeFi Hub, offline fixtures with provenance, and upstream-shaped drafts plus PR descriptions in `drafts/` for the user to submit. Not affiliated with DefiLlama. Nothing has been posted upstream.

Package `@sik/dex-volume` (private; was `@sik/defillama-adapters`). Node ≥ 22.18 (type stripping), pnpm 10.22.0, TypeScript ^7, `@stellar/stellar-sdk` ^17.3.

## Status (2026-11-08)

MVP for an investor demo: see MVP-PLAN.md, DEMO.md (click-by-click), PITCH.md, DEPLOY.md.

| Part | State |
|---|---|
| Prior art (DLA-001) | Done 2026-11-03. No existing or pending volume adapter for the four venues; Scopuly/StellarX front-end overlap noted (PRIOR-ART.md) |
| Harness: cache-first polite HTTP, FetchOptions/Balances mimic, CLI | Works |
| `stellar-dex` (Horizon order-book trades) | Works live and offline; issuer mint/redeem trades excluded |
| `stellar-amm` (Horizon pool trades) | Works live and offline. Costly: 469 Horizon pages for the 2026-11-07 12:00 UTC hour |
| `sushi-stellar`, `phoenix-defi-hub` (factory pools, swaps via RPC getEvents) | Work for windows inside RPC retention (~7 days). **Pool discovery changed 2026-11-08:** Stellar Expert now answers HTTP 402 for contract events, so pools come from a committed snapshot (through ledger 65,287,832) plus RPC factory events (DLA-019). Live runs throw once that ledger leaves RPC retention, about 2026-11-10 [E], until the snapshot is refreshed (DLA-025) |
| `stellarbroker` | Stub: throws `NotAvailable("DLA-007")`. No public data source found |
| Measured (local USD, recorded mainnet captures) [V] | 2026-11-02 12-13 UTC: SDEX $24,927, AMM $6,990, Sushi $1,439, Phoenix $0. 2026-11-03 15-17 UTC: Sushi $7,031, Phoenix $12.67. 2026-11-07 full UTC day: Sushi $22,432.61, Phoenix $62.39. 2026-11-07 12-13 UTC: SDEX $20,471, AMM $5,471, Sushi $1,803, Phoenix $5.61 (TESTING.md §3) |
| Cross-check | XLM/USDC 24 h: equal to Horizon `/trade_aggregations` (0.00%, 46,640 trades); Stellar Expert shows +1.2% trades, +6.9% volume, unexplained (DLA-017) |
| Drafts | Horizon drafts (helper + stellar-dex + stellar-amm) run on fixtures through local shims and equal the local adapters. Dune drafts (sushi-stellar, phoenix-defi-hub) type-check only: **SQL never run** (DLA-010, no Dune account). Nothing posted (G-OUTREACH) |
| Dashboard `web/` | Builds offline from `web/src/data/demo.json` (`pnpm demo:data`, fixtures only). Four views: overview, method and cross-check, live sample (two read-only Horizon GETs on click, exercised once 2026-11-08), adapters and drafts. Light/dark, 375 px checked. Not hosted |
| Audit fixes (2026-11-08) | Issuer-trade wording now says only what is verified (USDC issuer account traded 1:1 against `USDCAllow`, issued by another account; what that asset is stays [U]). Page-count claim restated as an estimate. Hero states that 0.00% checks paging completeness against Horizon, not accuracy, and shows the Stellar Expert gap. Chips read "captured <date>". Method table has a swipe hint at 375 px; favicon added. **Not fixed:** Stellar Expert gap (DLA-017), snapshot refresh (DLA-025) |
| Tests | `pnpm check`: lint, typecheck, 50 tests offline (2026-11-08) |
| Not checked | Upstream test runner (not run by rule), any Dune query, full UTC days for SDEX/AMM, wash trading (DLA-013), fees (DLA-015) |

Kit note: `web/src/ui/kit/GateBadge.tsx` (copied from `design/components/`) gained `relative` on the badge so its screen-reader text cannot widen the page at 375 px; the same fix may help other projects (raised in the session report, not edited in `design/`).

## Commands

```
pnpm install
pnpm check                         # lint + typecheck + tests (offline)
npx tsc -p drafts/tsconfig.json    # drafts + shims type-check
node src/cli.ts list
node src/cli.ts run stellar-dex --start 2026-11-02T12:00:00Z --end 2026-11-02T13:00:00Z --offline --cache fixtures/hour-2026-11-02T12/http
node src/cli.ts run sushi-stellar --start <t> --end <t>            # live, read-only, ≤ 2 req/s
node src/cli.ts capture <set> --start <t> --end <t> <slug...>       # new fixture set
node src/cli.ts crosscheck-xlm-usdc                                  # live cross-check
node scripts/pool-registry-snapshot.ts                               # rebuild fixtures/pool-registry (offline)
pnpm demo:data                                                       # fixtures -> web/src/data/demo.json
pnpm web:build                                                       # demo:data + install + build web/ -> web/dist
cd web && pnpm preview                                               # serve the dashboard on :4173
```

## Layout

`src/` harness, sources and adapters · `test/` node:test suites · `fixtures/` captured sets and the pool registry snapshot · `drafts/` upstream-shaped files, shims and PR texts · `web/` investor dashboard · `scripts/` lint, demo data, pool snapshot · `prior-art-raw/` search outputs. See ARCHITECTURE.md, SPEC.md, TESTING.md.
