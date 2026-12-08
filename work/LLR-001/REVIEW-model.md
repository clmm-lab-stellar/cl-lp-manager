<!-- Saved by the Lead from the combined reviewer's report (fresh context, read-only), 2026-11-28, with the Lead's response per finding. -->
# Review: LLR-001 (combined: model + Tier B gate checklist)

**Verdict at review: not ready.** There were 3 medium findings and 6 low ones. The content of the source backup itself was exact.

| # | Sev | Finding | Response |
|---|---|---|---|
| F1 | medium | The backup dropped `.cache/`, while MIGRATION said the caches stay "in the backup". That is 92 MB of raw captures, some cited as [V] evidence: `defillama-adapters/.cache/capture-2026-11-08.log`, `.cache/check.log`, the raw Horizon pages, and `lending-risk-lab/.cache/prior-art`. The defect started in contract AC1. | **Fixed.** Second tarball `llr-caches-2026-11-28.tar.gz` added. Contract amended. MIGRATION now says caches are copied locally (git-ignored) at each move. |
| F2 | medium | Root `Cargo.toml` had version 0.0.0, but sdx uses 0.1.0. That value is in sdx's User-Agent, its API `version` field and the recorded `sdx_version` in provenance. The file also lacked `[workspace.dependencies]` and `[profile.dev.package.stellar-xdr]`. `sdex-orderbook/Cargo.toml` was not mapped. | **Fixed.** Version is now 0.1.0. Dependencies and pins were copied and diff as identical. The profile was added. The `sdx-core` path is now `crates/sdx-core`. A MIGRATION row was added. |
| F3 | medium | `check.sh` could pass while skipping checks that exist: crates were detected by the `members = []` text; `--offline` was dropped; the contracts clippy step was dropped; `web/<module>/` and `site/` were never checked. | **Fixed.** Crates are now detected by `crates/*/Cargo.toml` and must be workspace members. Cargo runs with `--offline --locked`. Contracts clippy is back. Web apps and the site run typecheck, test and build, and the script fails if they are not installed or not wired in. |
| F4 | low | NOTICE said the attribution is copied "unchanged", but the target paths move to `crates/sdx-core`. | **Fixed.** NOTICE and MIGRATION now say the paths are updated, and name `docs/THIRD_PARTY.md`. |
| F5 | low | `docs/GATES.md`: "x402-paid since 2026-11-08" is not supported. DefiLlama PRs merged 2026-11-07 already cite the 402, and the x402 header was only seen 2026-11-27. G-PAID-API also lets the user approve agent spend, which contradicts ENGINEERING. | **Proposed to the user.** `docs/GATES.md` is user-only (ENGINEERING section 10). The auto-mode safety check correctly blocked the Lead's edit. |
| F6 | low | `docs/GATES.md`: G-LICENCE is weaker than the kit version (no `THIRD_PARTY.md`, no GPL/BUSL rule). G-NUMBERS is missing the provenance chip rule. | **Proposed to the user** (same reason). |
| F7 | low | `.gitignore` was missing `*.secret`, `contracts/**/test_snapshots/` and package `out/`. | **Fixed.** |
| F8 | low | MIGRATION was missing the lockfiles, the `.gitignore` files, `cl-lp-manager/LICENSE` and `sdex-orderbook/Cargo.toml`. | **Fixed** (rows added). |
| F9 | low | There was no `EVIDENCE.md`; the restore test and secrets scan were not recorded; TASKS showed REVIEW before the Verifier step. | TASKS is back to IN-PROGRESS. The Verifier writes `EVIDENCE.md` next. |

**Reviewer disclosure.** Its read-only `git status` on cl-lp-manager and sdex-orderbook changed the modification time of their `.git` folders, through git's lock file. No content changed.
