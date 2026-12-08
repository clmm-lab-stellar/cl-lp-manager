<!-- SPDX-License-Identifier: Apache-2.0 -->
# LLR-001: Backup and monorepo scaffold
Tier: B        Milestone: M1        Date: 2026-11-28
Approved by the user: not needed for Tier B (the user asked to begin M1 on 2026-11-28)
METHOD version: none yet (docs/METHOD.md is created in M5)

## Goal
Back up the four source projects, then create an empty monorepo skeleton that the next milestones move code into: a pnpm workspace, a Cargo workspace, a separate contracts workspace, one check script, the monorepo ADR, the migration map, the gates file, and the ticket list. No source code moves in this ticket.

## Acceptance criteria
- [ ] `../../backups/llr-sources-2026-11-28.tar.gz` + `.sha256`, holding the four projects (including the `.git` folders of cl-lp-manager and sdex-orderbook) without `target/`, `node_modules/`, `.cache/`, `dist/`, `demo-dist/`, `.astro/`, `sdex-orderbook/data/`; no key or env files.
- [ ] **Amended 2026-11-28 after review F1:** a second backup `../../backups/llr-caches-2026-11-28.tar.gz` + `.sha256` with the three `.cache/` folders (raw captures cited as evidence; not re-capturable while Stellar Expert is paid).
- [ ] Restore test: the tarball extracts into a scratch folder and file counts match the source minus exclusions.
- [ ] Root `package.json` + `pnpm-workspace.yaml` (`packages/*`, `web`), `tsconfig.base.json` with the four projects' shared compiler options.
- [ ] Root `Cargo.toml` workspace with `crates/*` (empty members), `rust-toolchain.toml` 1.97.1, `rustfmt.toml` from sdex-orderbook.
- [ ] `contracts/` placeholder documented as its own Cargo workspace (filled at M3).
- [ ] `scripts/check.sh` runs with `set -euo pipefail`, skips empty parts, exits 0 on the empty scaffold.
- [ ] `docs/adr/ADR-0001-monorepo.md` (consistent with kit ADR-0002 as amended 2026-10-31), `MIGRATION.md` (every source path mapped), `docs/GATES.md` (kit gates + this project's gates), `TASKS.md` (LLR tickets, old prefixes kept), `README.md`, `LICENSE` (Apache-2.0), `NOTICE` (stub; go-stellar-sdk attribution arrives with M4), `.gitignore`.
- [ ] The four source projects are untouched (no file in them changed).

## Files in scope
- `../../backups/llr-sources-2026-11-28.tar.gz{,.sha256}` (new)
- In this project: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `tsconfig.json`, `Cargo.toml`, `rust-toolchain.toml`, `rustfmt.toml`, `.gitignore`, `LICENSE`, `NOTICE`, `README.md`, `MIGRATION.md`, `TASKS.md`, `docs/GATES.md`, `docs/adr/ADR-0001-monorepo.md`, `scripts/check.sh`, `contracts/README.md`, `packages/.gitkeep`, `crates/.gitkeep`, `work/LLR-001/`

## Gates touched
- G-SECRETS: tarball scanned for key/env files.
- Read-only mainnet, G-VALUE, G-OUTREACH: no network, no contracts built or deployed, nothing posted.
- G-LICENCE: LICENSE is Apache-2.0 copied from lending-risk-lab; NOTICE stub names the go-stellar-sdk ports to come.

## Rules covered
- ENGINEERING section 9 layout; DT-08 groundwork (byte-identical moves start in M2).

## Captures needed
- none

## Evidence to collect
- tar, sha256sum, entry counts, exclusion grep, secrets grep, restore test → EVIDENCE.md
- `bash scripts/check.sh` → exit 0
- `find` over the four source projects for files newer than the start of this ticket → none

## What these checks cannot catch
- The backup is on the same disk as the sources; a disk failure loses both.
- An empty scaffold passing `check.sh` says nothing about whether the moves in M2-M4 will build; it only proves the script and workspace files parse.
- The project name is still the working name `liquidity-lending-risk`; renaming later touches package names and docs.

## Out of scope
- Moving any code (M2-M4); CI (M5); installing dependencies; git init (open decision); the final name and repository (open decision, asked at the end of M1).
