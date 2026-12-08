<!-- SPDX-License-Identifier: Apache-2.0 -->
# Evidence: LLR-001
Tree hash (final, after the check.sh fix): `caaa77b4894ecb0907ca56ed82662db6eadb3f0fb1a0aa20dccaa899cf9e5fdc` (no git: sha256 over the sorted `sha256sum` lines of the 36 files in the project, excluding `research_notes/` and `work/`; file list and per-file hashes in `logs/17-tree-files.txt` and `logs/17-tree-sha256sums.txt`). Only `scripts/check.sh` differs from the first-pass hash `910ff44c...fc8b` (`logs/13-*`, now superseded; check.sh was `c8d5ca11...` and is now `dcf4e18c...`).
Last edit: 2026-11-28 07:15:12 +0100 (`scripts/check.sh`, the Implementer's fix of line 26; before that `MIGRATION.md`, `TASKS.md` 07:09:17 and `.gitignore` 07:08:23)
Verifier run: first pass 2026-11-28 07:10:05 to 07:14; re-verification after the fix 07:15:39 to 07:16. Rows 1 to 5 and 7 to 14 ran in the first pass against files that did not change afterwards (the tree hash diff shows `scripts/check.sh` as the only changed file); rows 16 to 18 started after the last edit.

**Overall result: green on the final tree.** After the fix, `bash scripts/check.sh` exits 0 (row 16) and the script fails closed in three scratch cases (row 17). Rows 6, 6b, 6c and 13 are stale: they describe the tree before the fix and are kept as the record of the failed first pass. See "Acceptance criteria" at the end. Open item for the user: the F5/F6 wording fixes in `docs/GATES.md`.

All commands ran with `set -o pipefail`. Paths below are relative to the project root; `$S` is the scratch folder `/tmp/claude-1000/.../scratchpad/llr-verify` (deleted at the end). "Exit" is the exit code of the command being checked, not of `tee`.

| # | Command (set -o pipefail) | Exit | Start | Log |
|---|---|---|---|---|
| 1 | `cd ../../backups && sha256sum -c llr-sources-2026-11-28.tar.gz.sha256; sha256sum -c llr-caches-2026-11-28.tar.gz.sha256`; `stat -c %s` | 0, 0 (both `OK`) | 07:10:05 | `work/LLR-001/logs/01-sha256.log` |
| 2 | `tar -tzf` both tarballs; entry counts per project; grep for excluded dirs, `.cache`, `.git/HEAD`, secret-like names; caches vs `find ../<p>/.cache` | tar 0, 0; excluded-dir hits 0; secret-name grep 1 (no match) | 07:10:14 | `logs/02-tar-checks.log`, `02b-details.log`, `02-sources-list.txt`, `02-caches-list.txt` |
| 3 | extract both tarballs into `$S/src`, `$S/caches` | 0, 0 | 07:10:30 | `logs/03-extract.log` |
| 4 | `grep -rIaE '\bS[A-Z2-7]{55}\b'` over both extracted trees (text and binary), secret-like names, PEM headers | seed grep 1 (no match, text and binary); names 0; PEM grep 1 (no match) | 07:10:47 and 07:11:28 | `logs/04-secrets.log`, `04b-privkey.log`, `04-seed-hits*.txt` (empty) |
| 5 | restore test: sorted file list + `sha256sum` of contents, source (minus exclusions) vs extracted, per project; `.cache` vs caches tarball | 0 (all MATCH) | 07:11:37 | `logs/05-restore.log` |
| 6 | `bash scripts/check.sh` (STALE: tree before the fix) | 1 (FAIL) | 07:12:01 | `logs/06-check.log`; diagnosis `06b-check-diagnostic.log` |
| 7 | `cargo metadata --no-deps --offline --format-version 1` in the project root | 0 (0 packages, 0 members) | 07:12:23 | `logs/07-cargo-metadata.log`, `.json`, `.err` |
| 8 | root `Cargo.toml` vs `../sdex-orderbook/Cargo.toml`; `tsconfig.base.json` compilerOptions vs the three TS projects; `cmp` of LICENSE, rustfmt.toml, rust-toolchain.toml | `cmp` 0, 0, 0, 0; section diff 1 (only `sdx-core` path) | 07:12:31 | `logs/08-config-compare.log` |
| 9 | `find` over the four source projects newer than `logs/start.marker` (prune node_modules, target, .cache) | 0; 2 hits (see below) | 07:12:37 | `logs/09-sources-untouched.log` |
| 10 | every file in the contract's "Files in scope" exists | 0 (all present) | 07:12:47 | `logs/10-scope.log` |
| 11 | relative-link check on README.md, MIGRATION.md, ADR-0001 | 0 (but see note: the three files contain zero markdown links) | 07:12:58 | `logs/11-links.log` |
| 12 | backticked paths exist; every MIGRATION source path exists in `../<project>/`; top-level coverage read | 0; 0 missing | 07:13:14 | `logs/12-docs-migration.log`, `12b-coverage.log` |
| 13 | tree hash: `find -type f \| sort \| xargs sha256sum \| sha256sum` | 0 | 07:13:28 | `logs/13-tree-hash.log` |
| 14 | ADR-0002 / GATES.md read for context | 0 | 07:13:48 | `logs/14-adr-gates.log` |
| 15 | DIAGNOSTIC ONLY (STALE): `check.sh` copied to scratch with a one-line patch, run there | 0 | 07:13:39 | `logs/06c-check-patched-copy-diagnostic.log` |
| 16 | `bash scripts/check.sh` on the real tree, after the fix | **0** | 07:15:39 | `logs/15-check-after-fix.log` |
| 17 | Fail-closed tests in three scratch copies of the project (real tree untouched): (a) `site/package.json` with a build script, no `node_modules`; (b) `crates/x/Cargo.toml` not in `members`; (c) `packages/x/package.json` without a `check` script | 1, 1, 1 (each FAIL, as required) | 07:15:47 | `logs/16-fail-closed.log` |
| 18 | Tree hash again (same method as row 13), diff of per-file hashes vs row 13, and the `find -newer start.marker` re-run | 0; hash differs only in `scripts/check.sh`; `-newer` lists the same two `.git` folders | 07:15:52 | `logs/17-tree-hash-after-fix.log` |
(Row 13 is the first-pass tree hash, superseded by row 18. The scratch folder was deleted after row 17; no `Cargo.lock` exists in the real tree.)

## Results

### 1. Backups (rows 1, 2, 4)
- `llr-sources-2026-11-28.tar.gz`: 65,798,760 bytes, sha256 `57cc6d02...bff8`, `sha256sum -c` OK. 3,858 entries: cl-lp-manager 673 (447 files), defillama-adapters 1,719 (1,161), lending-risk-lab 459 (435), sdex-orderbook 1,007 (734).
- Excluded directories in the sources tarball: 0 entries under `target/`, `node_modules/`, `dist/`, `demo-dist/`, `.astro/`, `.cache/`; 0 entries under `sdex-orderbook/data/`. The only `data/` paths are `sdex-orderbook/web/src/data/` and `sdex-orderbook/site/src/data/` (real source folders, not the working state).
- `cl-lp-manager/.git/HEAD` and `sdex-orderbook/.git/HEAD` are both present.
- `llr-caches-2026-11-28.tar.gz`: 21,050,706 bytes, sha256 `ee7e326a...ef2e`, `sha256sum -c` OK. 1,707 entries, all under `<project>/.cache`, exactly three top-level folders: cl-lp-manager 628 entries / 626 files, defillama-adapters 1,033 / 788, lending-risk-lab 46 / 43. `find ../<p>/.cache` gives the same numbers (628, 1,033, 46 entries; 626, 788, 43 files). `sdex-orderbook` has no `.cache`.
- Secrets: no file name matching `.env*`, `*.pem`, `*.key`, `*.secret`, `id_rsa*`, `*.p12`, `*.pfx`, or containing "secret", in either tarball or in the extracted trees. No match for `\bS[A-Z2-7]{55}\b` in any extracted file (text or binary) and no `BEGIN ... PRIVATE KEY` header. Git objects are compressed, so the scan does not see inside them.

### 2. Restore test (row 5)
| Project | Files (source minus exclusions) | Restored | Sorted list | sha256 over contents |
|---|---|---|---|---|
| lending-risk-lab | 435 | 435 | identical | identical (`f304e8ba...2cb5`) |
| defillama-adapters | 1,161 | 1,161 | identical | identical (`f4e1ca21...d072`) |
| cl-lp-manager | 447 | 447 | identical | identical (`1792ae26...e3084`) |
| sdex-orderbook | 734 | 734 | identical | identical (`72022d1f...1e36`) |
| `.cache` lending-risk-lab | 43 | 43 | identical | identical (`0b8f786b...09f`) |
| `.cache` defillama-adapters | 788 | 788 | identical | identical (`5215d8ce...19aa`) |
| `.cache` cl-lp-manager | 626 | 626 | identical | identical (`2a0cea07...38e6`) |

This also shows the four source trees (minus exclusions) are byte-identical today to what was tarred at 06:57 and 07:07.

### 3. `bash scripts/check.sh` (rows 6, 16, 17)
**Final tree (row 16): exit 0.**
```
== shell syntax
== TypeScript packages: none yet, skipped
== Web apps and site: none yet, skipped
== Rust: no crates yet, skipped
== Rust contracts: not moved in yet, skipped
== all checks passed
```
**Fail-closed tests (row 17, scratch copies only):**
| Case | Added to the copy | Exit | Message |
|---|---|---|---|
| (a) | `site/package.json` with a build script, no `node_modules` | 1 | `FAIL: site has no node_modules; run 'pnpm --dir site install --frozen-lockfile' first` |
| (b) | `crates/x/Cargo.toml` (minimal package), not in `members` | 1 | `FAIL: crates/x/Cargo.toml is not a workspace member (Cargo.toml members)` |
| (c) | `packages/x/package.json` with no `check` script | 1 | `FAIL: packages/x has no 'check' script` |

**First pass (STALE, rows 6, 6b, 6c).** Before the fix the script exited 1 on the empty scaffold with `FAIL: site has no node_modules`. Cause: line 26 was `apps=(web/*/package.json site/package.json)`; `site/package.json` has no wildcard, so `nullglob` never dropped it and the array was never empty. The Implementer's `logs/check.log` (06:59:38) is also stale: it predates the 07:08:23 edit of the script that introduced the bug. The fix (07:15:12) is `apps=(web/*/package.json)` followed by `[ -f site/package.json ] && apps+=(site/package.json)`. Row 15 (the earlier scratch patch) is superseded by rows 16 and 17.

### 4. Config comparisons (rows 7, 8)
- `cargo metadata --no-deps --offline --format-version 1` parses: 0 packages, `workspace_members: []`, workspace root is the project. `Cargo.lock` did not exist before and does not exist after (nothing to remove). Toolchain 1.97.1 is installed, so no download was attempted.
- Root `Cargo.toml` vs `../sdex-orderbook/Cargo.toml`: `[workspace.package]` and `[workspace.dependencies]` are identical after stripping comments and blank lines, except the `sdx-core` path (`crates/core` becomes `crates/sdx-core`). `[profile.release]` and `[profile.dev.package.stellar-xdr]` are identical. Other differences in the raw diff: `members = []` instead of `["crates/core", "crates/cli"]`, the SPDX/header comments, two added comment lines, one extra blank line.
- `tsconfig.base.json` compilerOptions are identical (`jq -S`) to those of lending-risk-lab, defillama-adapters and cl-lp-manager.
- `cmp`: `LICENSE` equals both `../lending-risk-lab/LICENSE` and `../cl-lp-manager/LICENSE` (Apache License 2.0); `rustfmt.toml` and `rust-toolchain.toml` equal sdex-orderbook's.

### 5. Sources untouched (row 9)
`find ../lending-risk-lab ../defillama-adapters ../cl-lp-manager ../sdex-orderbook -newer logs/start.marker` (marker mtime 06:57:23) prints exactly two entries, both directories:
- `../cl-lp-manager/.git` (mtime and ctime 07:04:24.34)
- `../sdex-orderbook/.git` (mtime and ctime 07:04:24.38)

Explanation: these match the reviewer's disclosure (a read-only `git status` creates and removes git's lock file, which bumps the directory mtime). Nothing inside either `.git` is newer than the marker (the `index` files are still dated 2026-11-09), the mtime only changed on the folder itself, and the content comparison in row 5 matches the tarball exactly. Hits inside `node_modules/`, `target/` and `.cache/`: 0. So the contract line "find ... newer ... none" is literally not met (two hits); the content criterion "no file in them changed" is met.

### 6. Files in scope, links, MIGRATION (rows 10 to 12)
- All files in the contract's "Files in scope" exist, including both tarballs and `.sha256` files. `work/LLR-001/EVIDENCE.md` exists as of this write.
- README.md, MIGRATION.md and ADR-0001 contain no markdown links (`](...)` count is 0), so a link check passes vacuously. Their references are backticked paths. Those exist: `MILESTONES.md`, `ENGINEERING.md`, `MIGRATION.md`, `docs/GATES.md`, `scripts/check.sh`, `LICENSE`, `NOTICE`, both tarballs. `docs/METHOD.md` is named in the ADR and does not exist; the text says it comes at M5 (planned, not a broken reference).
- MIGRATION: all 54 source paths named in the first column (63 after expanding braces) exist under `../` (0 missing). The top-level entries of each source project were read against the map; the only top-level items not named are README.md (covered by the "Each project's README becomes docs/<module>/README.md" rule), the excluded directories, and per-project `test/`, covered by `src/, test/, ...` rows (sdex-orderbook has no `test/`). The `fixtures/`, `out/` and `contracts/` sub-folders in the map match what is on disk.

### 7. docs/GATES.md and the ADR
- `docs/GATES.md` exists with the nine gates. Open item, not a Verifier failure: review findings F5 (the "x402-paid since 2026-11-08" wording; G-PAID-API letting the user approve agent spend) and F6 (G-LICENCE missing `THIRD_PARTY.md` and the GPL/BUSL rule; G-NUMBERS missing the provenance chip rule) are pending the user, because `docs/GATES.md` is user-only. Row 14 shows the F5 text is still in the file.
- ADR-0001 says it is consistent with kit ADR-0002 as amended on 2026-10-31. `../../docs/CHANGELOG.md` records "ADR-0002 amended (intra-project workspaces)". I did not compare the amended ADR-0002 text with ADR-0001 line by line.

## Red run (before implementation)
Not applicable: Tier B ticket, no code and no tests. There is no `tests.lock`.

## Not run, and why
- `sha256sum -c work/LLR-001/tests.lock`: no such file; the ticket has no tests.
- Replay twice, golden incident suite, RK-10 false-positive count: no code, no captures, no outputs in this ticket (M1 scaffold only).
- `pnpm install`, `cargo build/test/clippy`: forbidden for this run, and nothing exists to build.
- `docs/METHOD.md` and `scripts/check-claims.sh` claims audit: neither exists until M5.
- Any network call, including checking the upstream repositories: forbidden.
- A line-by-line comparison of ADR-0001 against the amended kit ADR-0002 and of GATES.md against `../../docs/GATES.md`.
- Any git command: the repository state of the source projects must not change; the tree hash above is a file hash instead.

## What a green result here does not establish
- The backups are on the same disk as the sources; a disk failure loses all of them.
- An empty scaffold passing `check.sh` says nothing about whether the moves in M2 to M4 will build. It proves only that the script and the workspace files parse. The fail-closed tests in row 17 show the three guard branches (site not installed, crate not a member, package without `check`) stop the script; the pnpm run, cargo fmt, clippy and test branches, the contracts branch and the web-app build branch have never been exercised by a real run, so a typo in them would not show.
- The secret scan sees file names and plain text. It cannot see inside git objects (compressed) and says nothing about a secret in a differently shaped value.
- The restore test proves the tarballs reproduce the source tree as it was when listed; it does not prove the source tree builds.
- The relative-link result is vacuous: the three documents contain no markdown links.
- The `find -newer` check relies on file mtimes, which can be reset. The content hashes in row 5 are the stronger evidence.
- The tree hash covers file contents only; it excludes `research_notes/` and `work/`, and says nothing about the state of the four source projects.
- The project name is still the working name; renaming later touches package names and docs.

## Acceptance criteria
| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Sources backup + `.sha256`: four projects, both `.git` folders, no excluded dirs, no key or env files | **Met** | Rows 1, 2, 4. `sha256sum -c` OK; 0 excluded entries; both `.git/HEAD` present; 0 secret-like names; 0 seed or PEM matches |
| 2 | Amended: caches backup + `.sha256` with the three `.cache/` folders | **Met** | Rows 1, 2, 5. `sha256sum -c` OK; exactly three `.cache` folders; counts equal `find` on the sources; contents identical |
| 3 | Restore test: extracts, file counts match source minus exclusions | **Met** | Row 5. 435 / 1,161 / 447 / 734 files and the caches 43 / 788 / 626 all match, lists and content hashes identical |
| 4 | Root `package.json`, `pnpm-workspace.yaml` (`packages/*`, `web`), `tsconfig.base.json` with the shared options | **Met** | Rows 8, 10. `package.json` parses; workspace lists `packages/*` and `web`; compilerOptions identical to all three TS projects |
| 5 | Root `Cargo.toml` workspace with `crates/*` (empty members), `rust-toolchain.toml` 1.97.1, `rustfmt.toml` from sdex-orderbook | **Met** | Rows 7, 8. `cargo metadata` parses; `members = []`; toolchain and rustfmt `cmp` identical; workspace sections match sdex-orderbook except the `sdx-core` path |
| 6 | `contracts/` placeholder documented as its own Cargo workspace (filled at M3) | **Met** | Row 10; `contracts/README.md` states it |
| 7 | `scripts/check.sh` uses `set -euo pipefail`, skips empty parts, exits 0 on the empty scaffold | **Met** (was not met in the first pass; fixed 07:15:12) | Rows 16 and 17. `set -euo pipefail` is on line 5; on the final tree the run exits 0 with every empty part skipped; in scratch copies it exits 1 when a site is not installed, a crate is not a member, or a package has no `check` script. Row 6 (exit 1) is stale: it was the tree before the fix |
| 8 | ADR-0001 (consistent with kit ADR-0002 as amended), `MIGRATION.md` (every source path mapped), `docs/GATES.md`, `TASKS.md`, `README.md`, `LICENSE` (Apache-2.0), `NOTICE` stub, `.gitignore` | **Met, with one open item** | Rows 8, 10, 12, 14. All files exist; LICENSE is Apache-2.0 and identical to lending-risk-lab's and cl-lp-manager's; every MIGRATION source path exists and the top-level coverage is complete. Open: the F5/F6 wording fixes in `docs/GATES.md` are pending the user (user-only file). ADR-0001 vs ADR-0002 consistency taken from the CHANGELOG, not read line by line |
| 9 | The four source projects are untouched (no file in them changed) | **Met for content; the `find` line is not literally "none"** | Rows 5, 9, 18. The only `-newer` hits are the two `.git` folder mtimes (`cl-lp-manager/.git`, `sdex-orderbook/.git`, 07:04:24), caused by the reviewer's read-only `git status`; nothing inside them is newer. Content equals the backups (row 5), so no file changed |

Evidence-to-collect items: tar, sha256sum, entry counts, exclusion grep, secrets grep, restore test: done (rows 1 to 5). `bash scripts/check.sh` exit 0: met on the final tree (row 16; row 6 was the stale failed first pass). `find` newer than start: two `.git` directory hits, explained (rows 9, 18).

Ticket not marked done; the user sets DONE. Open item for the user (not a Verifier failure): `docs/GATES.md` wording fixes F5 and F6 from the review, because that file is user-only.
