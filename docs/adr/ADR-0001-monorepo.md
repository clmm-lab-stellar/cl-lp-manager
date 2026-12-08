<!-- SPDX-License-Identifier: Apache-2.0 -->
# ADR-0001: One repository for liquidity and lending risk, in cl-lp-manager

Date: 2026-12-08 (supersedes the 2026-11-28 scaffold version written in the working folder `liquidity-lending-risk/`). Status: accepted.

**Context.** Four Stellar Institutional Kit projects tell one story but were built apart (kit ADR-0002: independent projects):
- `lending-risk-lab`: TypeScript; Blend reserve scan and cost to move each price. No git.
- `defillama-adapters`: TypeScript; DEX volume for SDEX, the classic AMM, Sushi and Phoenix. No git.
- `cl-lp-manager`: TypeScript backtester plus a testnet Soroban vault. Public repo `clmm-lab-stellar/cl-lp-manager` with history and a live Pages site.
- `sdex-orderbook`: Rust; `sdx` rebuilds the SDEX order book from archives and the ledger lake. Public repo `sdex-orderbook/sdex-orderbook`.

Apart, they carry three HTTP clients, two copies of the Sushi factory and swap decoders, two Aquarius readers and two copies of the CAP-38 pool maths, and three depend on Stellar Expert, which is now paid. The research (MILESTONES Part 0) shows the product only stands out when the scan sees every venue the price feed reads, every pool, and history.

On 2026-12-08 two facts changed the plan:
- SDF's public warehouse Hubble (BigQuery) holds SDEX offer changes, pool snapshots, contract state and events by ledger. Assumed usable (`research_notes/hubble_history_check.md`). It replaces the history engine we would have built on `sdx`, and replaces Stellar Expert for events.
- The user chose `cl-lp-manager` as the home: it already has a public repository, real history and a live site.

**Decision.**
- **Home:** the `cl-lp-manager` repository. Its history is kept; its files moved to `packages/cl-backtest/` with `git mv`. lending-risk-lab and defillama-adapters were copied in as `packages/lending-risk/` and `packages/dex-volume/` (they had no git history). The repository name stays until the user decides on a rename (GitHub keeps redirects).
- **sdex-orderbook stays out.** It stays its own public project in maintenance mode, used once as an independent cross-check of Hubble at the YieldBlox ledger. No `crates/` workspace here.
- **TypeScript:** one pnpm workspace (`packages/*`) on one root lockfile, pinned to exactly the versions the three projects resolved (`@stellar/stellar-sdk` 17.4.0, TypeScript 7.0.2, `@types/node` 24.19.2). Each module's web app stays at `packages/<module>/web` on its own lockfile, outside the workspace (`--ignore-workspace`), until one console replaces them.
- **`contracts/`:** unchanged, its own Cargo workspace. The vault is retired: TESTNET ONLY, unaudited, kept green, no new work.
- **Checks:** one script, `scripts/check.sh`, locally and in CI: demo data regenerates byte-identical from fixtures, every package's `check`, every web app's typecheck and build, contracts fmt, clippy and tests.
- **Build style:** `ENGINEERING.md` (tiers, ticket loop, method and data rules), carried over from the working folder with its evidence in `work/LLR-001/`.

**Order.** Move in unchanged with checks green (this ADR) → CI, docs and the method document → one data layer with a Hubble capture step → venue coverage, pool coverage, risk rules, history → reports and one console → release.

**Consequences.**
- One install, one check command, one place for issues and the site.
- The site URL stays `clmm-lab-stellar.github.io/cl-lp-manager/` until the console replaces the backtest demo.
- Module docs moved two folders deeper, so links to kit-level docs (`../../docs/...`) inside `packages/*/` no longer resolve; fixed with the docs milestone.
- All gates carry over unchanged (`docs/GATES.md`).
