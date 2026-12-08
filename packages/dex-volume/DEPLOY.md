# Deploy checklist: defillama-adapters (DLA)

<!-- SPDX-License-Identifier: Apache-2.0 -->

Later-phase steps. None of this has been done: nothing is hosted, published or posted (2026-11-08). Every step below is the user's call; agents do not deploy, publish or open PRs (gates G-OUTREACH, G-VALUE).

## 1. What ships where

| Artifact | Destination | Status | Notes |
|---|---|---|---|
| `web/dist/` (investor dashboard, static) | Any static host (Cloudflare Pages, Netlify, GitHub Pages, S3 + CDN) | Builds offline | Relative base (`./`), hash routes, no server, no env vars. One outbound call, only when a viewer clicks "Read now": `GET https://horizon.stellar.org/trades?...` (two requests). Allow `connect-src https://horizon.stellar.org` if a CSP is set |
| Upstream PR 1: `drafts/upstream/helpers/stellar.ts`, `drafts/upstream/dexs/stellar-dex/index.ts`, `drafts/upstream/dexs/stellar-amm/index.ts` + text `drafts/pr/01-stellar-dex-and-amm.md` | Fork of `DefiLlama/dimension-adapters`, same paths | Ready for review | Runs on fixtures through local shims and equals the local adapters. Run upstream's own `pnpm test dexs stellar-dex <date>` in the fork before opening (not run here by rule) |
| Upstream PR 2: `drafts/upstream/dexs/sushi-stellar/index.ts` + `drafts/pr/02-sushi-stellar.md` | Same fork | **Blocked on DLA-010** | Dune SQL never run. Run it on Dune for 3 days and compare with `node src/cli.ts run sushi-stellar` (within 1%) before opening |
| Upstream PR 3: `drafts/upstream/dexs/phoenix-defi-hub/index.ts` + `drafts/pr/03-phoenix-defi-hub.md` | Same fork | **Blocked on DLA-010**; low volume (RISKS R4) | As PR 2 |
| `drafts/pr/04-stellarbroker-question.md` | The StellarBroker team, if the user wants | Not sent | A question, not a PR |
| npm package | None planned | - | `@sik/defillama-adapters` is `private: true`. The harness is a measurement tool for this repo, not a library; nothing here is meant for npm. If that changes, drop `private`, add `files` (`src/`, `README.md`, `LICENSE`), and decide the TS distribution (type stripping needs Node >= 22.18; publish compiled JS for wider use) |
| crates / GitHub Action / contracts | None | - | No Rust, no on-chain code, no testnet contract IDs: this project never writes to any network |

Files that must never go into an upstream PR: `drafts/upstream/adapters/types.ts`, `drafts/upstream/helpers/chains.ts`, `drafts/upstream/helpers/coreAssets.json`, `drafts/upstream/helpers/dune.ts`, `drafts/upstream/utils/fetchURL.ts` (each starts with `LOCAL SHIM, NOT PART OF ANY PR`).

## 2. Build commands (from a clean checkout)

```sh
cd projects/defillama-adapters
pnpm install --frozen-lockfile          # harness deps (@stellar/stellar-sdk, typescript)
pnpm check                              # lint + typecheck + tests, offline
npx tsc -p drafts/tsconfig.json         # drafts + shims type-check
pnpm demo:data                          # fixtures -> web/src/data/demo.json (no network)
cd web
pnpm install --frozen-lockfile
pnpm build                              # tsc --noEmit + vite build -> web/dist/
```

Or from the project root: `pnpm web:build` (runs `demo:data`, installs and builds `web/`).

Toolchain: Node >= 22.18 (tested on Node 24), pnpm 10.22.0. Fonts (Geist, OFL-1.1) are bundled; the build fetches nothing at runtime.

## 3. Environment variables

None. The harness endpoints are constants in `src/cli.ts` (`horizon.stellar.org`, `mainnet.sorobanrpc.com`, `api.stellar.expert`). The dashboard has no configuration.

## 4. Before going public

- [ ] Refresh the pool registry snapshot (DLA-025) or accept that live Sushi/Phoenix runs throw after about 2026-11-10 (the dashboard only shows recorded windows, so it is unaffected).
- [ ] Re-read every figure on the dashboard against `fixtures/*/provenance.json` (they are generated, but a human check before hosting is cheap).
- [ ] Decide whether to show the Stellar Expert gap (DLA-017) as is; it is currently labelled "Gap open".
- [ ] Add the host's URL to README; keep "Not affiliated with DefiLlama" in the footer.
- [ ] No analytics or third-party scripts were added; keep it that way unless disclosed.

## 5. What must not go to mainnet

Nothing in this project writes to any Stellar network, mainnet or testnet. All network use is read-only: Horizon GETs, RPC `getEvents`/`getHealth`, Stellar Expert GETs. There are no keys, no signing code and no contracts. Keep it that way: any change that adds a write path needs a new gate review (G-VALUE, G-SECRETS).

## 6. Audit

No audit is needed for value safety (no value is held or moved). What a reviewer should check before upstream PRs: the counting rules (`src/adapters/classicTrades.ts`, `src/adapters/sushiStellar.ts`, `src/adapters/phoenix.ts`), the issuer rule's breadth (RISKS R6), wash trading (DLA-013), and the Dune SQL once it has run (DLA-010).
