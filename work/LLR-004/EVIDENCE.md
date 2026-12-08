<!-- SPDX-License-Identifier: Apache-2.0 -->
# LLR-004 / LLR-005 evidence: CI, docs, method v0 (M3)

Date: 2026-12-08. Tier B (METHOD 0.1.0 needs the user's approval). Run by the Lead; no fresh-context review yet.

## Changes
- `.github/workflows/ci.yml`: runs `scripts/check.sh` on every push to main and every pull request (Node 24, pnpm 10.22.0, Rust 1.97.1 with clippy and rustfmt, contract crates fetched before the offline check).
- `scripts/check-claims.sh`, wired into `scripts/check.sh`: fails on claim words ("first-ever", "first to", "novel", "audited" not negated, "is/are safe", "guarantee", "risk-free", "unique"...) in READMEs, PITCH, DEMO, drafts and web sources; negated lines and `claims-ok:` lines pass.
  - Self-test: a scratch draft with "the first scanner", "is audited", "is safe to lend" failed the check with all three lines listed; file removed after.
- `docs/METHOD.md` 0.1.0 and `docs/METHOD-CHANGELOG.md`: a transcription of `classify` and `DEFAULT_PARAMS` as they run today; no behaviour change.
- `docs/PRIOR-ART.md`: whole-project prior art from the 2026-11-27 research notes (Damper, Keel, Stenion, StellarIndex, SDF's service, Hubble, Risk DAO, Peridot, YARV, DefiLlama, archived EVM tools). Two facts not in the notes were removed rather than kept (a DefiLlama licence and a Risk DAO product name).
- Package `AGENTS.md` files point to the root rules; kit-level doc references marked as outside this repository. A scan of every relative markdown link found none broken.

## Full check
`set -o pipefail; bash scripts/check.sh` on the staged tree: `logs/check.log`, final line `exit=0`. Includes the claims check (69 files), demo data byte-identical, 106 TS tests, 3 web builds, 18 contract tests.

## Not checked
- CI has not run on GitHub (nothing pushed); the workflow is untested there.
- METHOD 0.1.0 was not reviewed by a second reader against the code.
