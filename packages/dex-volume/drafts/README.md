# Drafts for DefiLlama dimension-adapters (not submitted)

Nothing here has been posted. The user opens the PRs (gate G-OUTREACH). Shapes follow `DefiLlama/dimension-adapters` at commit `c0bbb1a8` (2026-11-03), read through the GitHub API.

## Files that go into PRs

Copy these paths into a fork of `DefiLlama/dimension-adapters` at the same relative location:

| PR | Files | Description |
|---|---|---|
| 1. Stellar DEX + Stellar AMM volume | `upstream/helpers/stellar.ts`, `upstream/dexs/stellar-dex/index.ts`, `upstream/dexs/stellar-amm/index.ts` | `pr/01-stellar-dex-and-amm.md` |
| 2. Sushi Stellar volume | `upstream/dexs/sushi-stellar/index.ts` | `pr/02-sushi-stellar.md` |
| 3. Phoenix DeFi Hub volume | `upstream/dexs/phoenix-defi-hub/index.ts` | `pr/03-phoenix-defi-hub.md` |

PR 1 can be split in two (helper + `stellar-dex` first, `stellar-amm` second) if maintainers prefer one listing per PR.

`pr/04-stellarbroker-question.md` is not a PR: it is a short question the user may send to the StellarBroker team, because no public data source for its volume was found.

## Files that must NOT go into PRs (local shims)

`upstream/adapters/types.ts`, `upstream/helpers/chains.ts`, `upstream/helpers/coreAssets.json`, `upstream/helpers/dune.ts`, `upstream/utils/fetchURL.ts` stand in for upstream modules so the drafts type-check (`npx tsc -p drafts/tsconfig.json`) and the Horizon drafts run on this project's fixtures (`test/drafts.test.ts`). Each starts with `LOCAL SHIM, NOT PART OF ANY PR`. Upstream already has the real versions.

## What was and was not checked

| Draft | Checked here | Not checked |
|---|---|---|
| `helpers/stellar.ts`, `dexs/stellar-dex`, `dexs/stellar-amm` | Run offline on captured Horizon pages through the shims; output equals the project's own adapters byte for byte (`test/drafts.test.ts`) | Upstream `pnpm test`, upstream `ts-check` (we may not run their code); their Balances pricing of the three core tokens |
| `dexs/sushi-stellar`, `dexs/phoenix-defi-hub` (Dune SQL) | Type-check; event shapes and decoding rules are the ones tested on live RPC data in `src/adapters/` | **The SQL has never run.** No Dune account (DLA-010). The `data_decoded`/`topics_decoded` JSON formats are copied from the merged `dexs/soroswap` query, not observed. Run each query on Dune for 3 days and compare to `node src/cli.ts run <slug>` before opening the PR |

## Licence note

Upstream files carry no licence header and the repositories report no licence through the API. These drafts are written for this project; the user decides the licence terms when contributing. No upstream code was copied: the drafts reuse upstream's public interface names and follow the patterns described in its `AGENTS.md`.
