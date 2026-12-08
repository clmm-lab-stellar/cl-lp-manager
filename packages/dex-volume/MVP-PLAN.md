# MVP plan: defillama-adapters (DLA)

<!-- SPDX-License-Identifier: Apache-2.0 -->

Written 2026-11-08 at the start of the MVP session. Status values at the end of the session are in TASKS.md and README.md.

## 1. Current state (2026-11-08, before this session)

- Harness, four working adapters (Stellar DEX order book, Stellar AMM, Sushi Stellar, Phoenix DeFi Hub), one documented stub (StellarBroker, DLA-007), three fixture sets, upstream-shaped drafts and PR texts. `pnpm check` passed on 2026-11-04 (`.cache/check.log`).
- Measured: three windows (one hour on 2026-11-02, two hours on 2026-11-03, a 24 h XLM/USDC cross-check). No surface: numbers live in TESTING.md only.
- **New this morning:** a fresh capture (2026-11-08 ~05:40 UTC) failed. Stellar Expert's contract-events endpoint, which the Sushi and Phoenix adapters use to list pools, now answers `402 Payment Required`. The Soroban adapters can no longer run live as built. G-OUTREACH and the no-sign-up rule mean we do not pay or log in.
- Dune SQL in the Sushi and Phoenix drafts has never run (no Dune account, DLA-010). That stays true and is shown as such.

## 2. MVP definition (what an investor sees in 3-5 minutes)

A static web dashboard that opens on the project's most trustworthy measurement and lets the viewer click through:

1. **Hero:** the cross-check result. Our trade pipeline reproduces Horizon's own `/trade_aggregations` for XLM/USDC over 24 h exactly (46,640 trades, 0.00%), with the recorded ledger range and date.
2. **Venues by window:** measured USD volume per venue for each captured window (2026-11-02 hour, 2026-11-03 two hours, and the new 2026-11-07 captures if the capture succeeds), as ranked bars with a table view. Every figure carries its fixture chip (ledger range, capture date). Different window lengths are never put on one axis.
3. **What we do not count, and why:** issuer mint/redeem trades ($3.26M of $3.29M in one SDEX hour), trades with no USDC/EURC/XLM leg, with counts.
4. **Cross-check detail:** all ten comparisons, including the open Stellar Expert gap (+1.2% trades, +6.9% volume, DLA-017) shown as unexplained.
5. **Live sample (optional, read-only):** one click fetches the latest 200 order-book and 200 pool trades from public Horizon in the browser and classifies them with the same rules (counted / no core asset / issuer). Labelled Live read. No USD (no live price source in the browser).
6. **Adapters and drafts:** one page per adapter (source, rules, status) and per upstream draft (what was run, what was not). Dune drafts carry a "SQL never run" badge. Drafts are shown as unposted.

## 3. Surface choice

`web/`: Vite + React + TypeScript (strict) + Tailwind v4, static `dist/`, with three views: Overview, Method and cross-check, Adapters and drafts. The recommended surface also mentions a docs page; I put it inside the same app as the "Adapters and drafts" view instead of a separate Astro site. Reason: the docs content is five adapters, four PR drafts and one methodology page; a second toolchain (Astro + Starlight, ~200 MB node_modules) would double the build and hosting steps for no extra content. Developer docs that need more room stay in README/SPEC/TESTING, linked from the app.

Data comes from `pnpm demo:data` (`scripts/demo-data.ts`), which reads only committed fixtures (`fixtures/*/expected.json`, `provenance.json`, the cross-check summary) and adapter metadata, and writes `web/src/data/demo.json` with provenance. The app builds offline from that file.

## 4. Tasks this session

| Id | Task |
|---|---|
| DLA-019 | Pool registry fallback: when Stellar Expert refuses (402) or is missing offline, list factory pools from a committed snapshot of the 2026-11-03 Stellar Expert responses plus RPC `getEvents` on the factory for the ledgers after the snapshot. Throw when the gap is outside RPC retention. Tests first |
| DLA-020 | Re-capture 2026-11-07 windows (one full UTC day for Sushi + Phoenix, one hour for all four venues) through the fallback; fixture tests replay them offline |
| DLA-021 | `scripts/demo-data.ts` + `pnpm demo:data` producing `web/src/data/demo.json` with provenance; test that it is deterministic and every figure has a source |
| DLA-022 | Browser classifier for the live sample (`web/src/lib/classify.ts`) with a test proving it agrees with `addTrade` on every trade in the 2026-11-02 fixture |
| DLA-023 | `web/` dashboard per design/DESIGN.md (accent `defillama-adapters`, code DLA), both themes, 375 px, table view on every chart |
| DLA-024 | DEMO.md, PITCH.md, DEPLOY.md; README status table and TASKS statuses |

## 5. Left out, and why

- **Dune validation (DLA-010):** needs a Dune account; agents may not sign up. The UI says "SQL never run".
- **Multi-day sample for all venues (DLA-014):** one UTC day of Stellar AMM is thousands of Horizon pages (~4,700 at the 2026-11-02 rate, ~11,000 at the 2026-11-07 rate [E]; ~90 min or more at 1.1 s spacing). Out of the request budget for this session; the Soroban full day is cheap and is captured instead.
- **Wash-trade review (DLA-013), fees (DLA-015), history source (DLA-016), Stellar Expert gap (DLA-017):** analysis tickets, not needed to show what works; each is listed on the dashboard as open.
- **Re-running the XLM/USDC cross-check:** it depends on Stellar Expert's market endpoint, which may be behind the same paywall; the recorded 2026-11-03 result is shown with its date.
- **USD in the live sample:** no free browser-side price source is used; live amounts are shown in asset units.
- **Hosting, npm publishing, opening upstream PRs:** later phase (DEPLOY.md) and the user's call (G-OUTREACH).
