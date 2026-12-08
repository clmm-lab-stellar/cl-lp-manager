<!-- SPDX-License-Identifier: Apache-2.0 -->
# Migration map

Where each source project landed on 2026-12-08 (ADR-0001). Source paths are relative to `stellar-institutional-kit/projects/`.

Backups taken before any move: `../../backups/llr-sources-2026-11-28.tar.gz` (sources, both `.git` histories) and `../../backups/llr-caches-2026-11-28.tar.gz` (the three `.cache/` folders). Each has a `.sha256` beside it; evidence in `work/LLR-001/EVIDENCE.md`.

**Never committed:** `target/`, `node_modules/`, built `dist/`, `out/`, `.cache/`. The `.cache/` raw captures (some no longer re-capturable, because Stellar Expert is paid) were copied locally, git-ignored, beside each package so the docs that cite them still resolve.

## Move-in rule

Each project moved in as a whole unit under `packages/<module>/`, so every relative path inside it (fixtures, scripts, its web app importing `../../../src/...`) still works unchanged. Spreading files into shared top-level folders happens later, one module at a time, only where it removes a duplicate.

| Source | Landed at | How | Status |
|---|---|---|---|
| `cl-lp-manager/{src,test,scripts,fixtures,reports,web,docs}`, its `*.md`, `package.json`, `tsconfig.json` | `packages/cl-backtest/` (`@sik/cl-backtest`) | `git mv`, history kept | done (M2) |
| `cl-lp-manager/contracts/` | `contracts/` (unchanged) | stays | done (M2); vault retired |
| `cl-lp-manager/.github/workflows/pages.yml` | same path, build paths updated | edit | done (M2) |
| `lending-risk-lab/` (all but `node_modules`, `dist`, `out`, `.cache`, `LICENSE`) | `packages/lending-risk/` (`@sik/lending-risk`, bin `lrl`) | copy (no git history) | done (M2) |
| `defillama-adapters/` (all but `node_modules`, `dist`, `.cache`) | `packages/dex-volume/` (`@sik/dex-volume`); drafts stay in `packages/dex-volume/drafts/` (DRAFT, NOT SENT) | copy (no git history) | done (M2) |
| three `pnpm-lock.yaml` | one root `pnpm-lock.yaml`, importers per package, identical pins | rebuilt offline | done (M2) |
| three `web/pnpm-lock.yaml` | kept, each app installs with `--ignore-workspace` | stays | done (M2) |
| `liquidity-lending-risk/{ENGINEERING,CLAUDE,AGENTS,MILESTONES,TASKS}.md`, `.claude/`, `research_notes/`, `docs/GATES.md`, `docs/adr/`, `scripts/check.sh`, `tsconfig.base.json`, `work/LLR-001/` | same paths here | copy; MILESTONES, TASKS, ADR, check.sh revised | done (M2) |
| `liquidity-lending-risk/{Cargo.toml,rust-toolchain.toml,rustfmt.toml,NOTICE}` | not carried (no host crates; NOTICE rewritten) | dropped | done (M2) |
| `sdex-orderbook/` | not moved; stays its own project in maintenance mode | — | decided 2026-12-08 |
| read-only allowlist and guard (was only in `lending-risk/src/http.ts`), `sleep` (three copies) | `packages/net/` (`@sik/net`); all three HTTP clients call `assertReadOnlyRequest` before any live request; the allowlist is the union of what the packages call (adds `getEvents` for lending-risk) | moved, re-exported from the old paths | done (M4) |
| `SUSHI_FACTORY`, `AQUA_API` (two identical copies each), constant-product maths from `lending-risk/src/amm.ts` | `packages/venues/` (`@sik/venues`); differing decoders and readers deliberately not merged (`packages/venues/README.md`) | moved, re-exported from the old paths | done (M4) |

Old ticket prefixes stay as aliases in each package's `TASKS.md`: `CLP-`, `LRL-`, `DLA-`. New tickets use `LLR-NNN` in the root `TASKS.md`.
