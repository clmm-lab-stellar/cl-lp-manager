<!-- SPDX-License-Identifier: Apache-2.0 -->
# LLR-003 evidence: move-in (M2)

Date: 2026-12-08. Ticket tier B. Run by the Lead; not yet reviewed by a fresh-context reviewer.

## What moved
See `MIGRATION.md` and `docs/adr/ADR-0001-monorepo.md`. cl-lp-manager files moved with `git mv` into `packages/cl-backtest/` (history kept); lending-risk-lab and defillama-adapters copied into `packages/lending-risk/` and `packages/dex-volume/`.

## Baseline before the move (each project in its own folder)
- cl-lp-manager `pnpm check`: exit 0 (27 tests).
- lending-risk-lab `pnpm check`: exit 0, 29/29.
- defillama-adapters `pnpm check`: exit 0, 50/50.

## Dependencies
- One root `pnpm-lock.yaml` built from the three identical lockfile bodies, one importer per package, same pins (`@stellar/stellar-sdk` 17.4.0, `typescript` 7.0.2, `@types/node` 24.19.2). `pnpm install --offline --frozen-lockfile` succeeded; nothing downloaded.
- A plain offline re-resolve would have picked `@types/node` 24.19.4 (not in the store), which is why the lockfile was rebuilt by hand instead.
- Web apps: `pnpm install --ignore-workspace --frozen-lockfile --offline` on their own lockfiles; nothing downloaded.

## Full check after the move
Command: `set -o pipefail; bash scripts/check.sh`, run on the staged tree. Log: `logs/check.log` (final line `exit=0`).
- Demo data regenerated from fixtures for all three modules, `git diff --exit-code` clean (byte-identical).
- TypeScript: cl-backtest 27/27, dex-volume 50/50, lending-risk 29/29, 0 skipped (the schema test ran because demo data now regenerates first).
- Web apps: typecheck and build for all three.
- Contracts: fmt, clippy `-D warnings`, tests 1 + 2 + 13 + 2 = 18 passed.

## Found and fixed during the move
- `scripts/check.sh`: a literal `web/package.json` in a glob list would have failed the run when no root console exists (same class as the M1 `site/package.json` bug); now added only if the file exists.
- lending-risk's schema test silently skipped when `out/report.json` was absent; check order changed so it always runs.
- `packages/cl-backtest/scripts/testnet-vault.ts`: wasm path now `../../contracts/target/...`; `contracts:build` script likewise.

## Not checked
- CI and the Pages workflow have not run on GitHub (nothing pushed).
- `pnpm testnet:vault` was not re-run (testnet writes; vault retired).
- Live (non-replay) scans were not run.
