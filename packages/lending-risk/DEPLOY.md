<!-- SPDX-License-Identifier: Apache-2.0 -->
# DEPLOY: lending-risk-lab (later phase)

Nothing here has been done. This is the checklist for when the user decides to host and publish. Agents
do not deploy, publish or push (programme rule). The user runs every step.

## What there is to ship

| Artifact | Where | Build | Status |
|---|---|---|---|
| Static dashboard | `web/dist/` | `pnpm web:build` (= `pnpm demo:data && pnpm --dir web install --frozen-lockfile && pnpm --dir web build`) | builds offline; not hosted |
| CLI + library | package `@sik/lending-risk-lab` (`bin: lrl` → `src/cli.ts`) | none: Node ≥ 22.18 runs the `.ts` sources by type stripping | private; not published |
| Report schema | `schemas/report.schema.json` (`$id https://sik/lending-risk-lab/report/v0`) | none | the `$id` host is a placeholder; set a real URL before publishing |
| Sample output | `out/report.json`, `out/report.md` | `pnpm demo:data` | regenerated from fixtures |
| Contracts | none | n/a | this project deploys **no contracts**, testnet or mainnet |

## 1. Static hosting of the dashboard

- Any static host (GitHub Pages, Cloudflare Pages, Netlify, S3 + CDN). Build command `pnpm web:build`,
  output directory `web/dist`, Node 24, pnpm 10.22.0.
- `vite.config.ts` sets `base: './'` and the app uses hash routes, so it works from any sub-path with no
  rewrite rules.
- No environment variables, no secrets, no backend, no cookies. Fonts are bundled (Geist, SIL OFL 1.1),
  so the page makes no third-party requests.
- Before going public: a fresh capture (step 3) so the dates on screen are recent, and a check that every
  chip still reads "Recorded mainnet capture" with the new ledger.

## 2. npm package (optional)

- Decide the public name (scope `@sik` is a placeholder) and flip `"private": true`.
- Node runs `.ts` by type stripping, which npm consumers on Node < 22.18 cannot. Either keep
  `engines: >=22.18` or add a `tsc` emit step to `dist/` and point `bin`/`exports` there.
- Add a `LICENSE` file with the Apache-2.0 text (none in the project yet; SPDX headers only). Include `src/`, `schemas/`, `README.md`, `LICENSE`; exclude `fixtures/`, `web/`, `.cache/`,
  `out/`.
- A GitHub Action wrapper (`uses: …/lending-risk-lab@v1` running `lrl scan --mode live`) is optional and
  not written.

## 3. Scheduled re-capture (if the hosted page should stay current)

```bash
pnpm capture --fixtures fixtures/mainnet          # read-only, about 3 minutes, ~255 requests
node scripts/amm-validation.ts --mode record      # optional: refresh the cross-check
pnpm check && pnpm web:build
```

- Endpoints (all public, read-only, no keys): Soroban RPC `mainnet.sorobanrpc.com`,
  `soroban-rpc.mainnet.stellar.gateway.fm`, `rpc.lightsail.network`; Horizon `horizon.stellar.org`;
  Aquarius `amm-api.aqua.network`. Optional env-free overrides via CLI flags `--rpc`, `--horizon`.
- Keep the request rate at or below 2 requests per second per host (the Fetcher default is a 450-500 ms
  gap). Do not run captures in parallel.
- If a scheduled job is used, commit the new fixtures and `web/src/data/demo.json` together, so the page
  and its provenance always match.

## 4. Must not happen

- **No mainnet writes, ever** (G-VALUE). The tool must not gain a signing path; `READ_ONLY_RPC` in
  `src/http.ts` refuses `sendTransaction`, and a test asserts it. Keep that test.
- No keys in the repo, the build or CI (G-SECRETS). The simulation source account is public and not ours.
- Do not present a hosted page as live data: it shows a recorded capture. A live mode would need its own
  "Live read" chips and rate limiting, and is not built.
- Do not pay for or sign up to stellar.expert (or any service) on the user's behalf. Full pool discovery
  (LRL-023) needs the user to choose an archive source.
- No outreach to pool operators, Blend, Script3 or oracle providers by agents (G-OUTREACH). Drafts only.

## 5. Before anyone acts on a flag

- Independent review of the method and thresholds (`--move-pct`, `--thin-ask-usd`, `--cheap-usd`).
- The remaining venues (LRL-022) and v1 oracle builds (LRL-024), or a clear note on the page that they are
  missing (the dashboard already carries it).
