<!-- SPDX-License-Identifier: Apache-2.0 -->
# MVP plan: lending-risk-lab (LRL)

Written 2026-11-08, before the MVP work started. Facts tagged [P] primary / [V] verified here / [E] estimate / [U] unverified.

## 1. Current state (checked 2026-11-08)

- `pnpm check` green: lint ok, `tsc --noEmit` ok, 18/18 tests pass offline [V 2026-11-08].
- Working CLI scanner (`pnpm scan`, live / record / replay): pool discovery from the 3 mainnet Blend factories, v1/v2 pool reads, oracle classification, SDEX order-book cost-to-move, the single flag rule `model.ts::classify`, `report.json` + `report.md` [V].
- Committed fixtures: 72 recorded mainnet answers for 3 pools, ledger <= 65,291,606, captured 2026-11-03 [P].
- YieldBlox 2026-02-22 backtest asserts the reconstructed incident config is flagged by the same `classify` [V].
- **Gaps:** cost-to-move counts SDEX resting offers only (LRL-015 TODO); only 3 of ~30 pools captured (LRL-017 TODO); no demo surface; reserves shown as contract ids, not symbols.
- AMM feasibility probe (live read-only, ledger 65,367,604, 2026-11-08) [V]:
  - Horizon `/liquidity_pools?reserves=A,B` returns classic (CAP-38) constant-product pools with `fee_bp` and reserves.
  - Aquarius pool contracts answer `get_tokens`, `get_reserves`, `get_fee_fraction` (bps) and `pool_type` by simulation. Example: the USTRY/USDC constant-product pool `CCX2TY…2MIA` holds 1,017,544.7 USTRY against 1,096,969.8 USDC, fee 30 bps.
  - The Aquarius public API `amm-api.aqua.network/pools/` lists 377 pools (278 constant product, 50 stable, 49 concentrated). It serves for discovery only, and every reserve figure is re-read on-chain.

## 2. MVP definition: what an investor sees in 3-5 minutes

A static web risk dashboard (`web/`), built offline from committed recorded mainnet captures, that walks:

1. **Fleet overview**: every Blend pool the factories deployed, with its status, oracle kind, cross-source median yes/no, reserve count, flagged count and worst ratio. Each figure carries a provenance chip (recorded mainnet capture, ledger, date).
2. **Pool → reserves → oracle config**: per reserve: symbol, collateral factor, supplied/borrowed USD, oracle price, max_dev, staleness window, flags in plain words.
3. **Cost-to-move vs borrowable**: the per-reserve cost to push the price +50%, split **by venue**: SDEX order book, classic AMM, Aquarius constant-product. Venues present but not modelled (Aquarius stable/concentrated) are listed as such, never counted. The split sits against the USD borrowable out of the pool's other reserves, with a log-log map of all reserves (chart + table).
4. **YieldBlox 2026-02-22 backtest story**: what happened (sourced), the reconstructed config (estimated fields labelled), the flag decision from the same `classify`, and the counterfactual hardened oracle that is not flagged.
5. **Method and limits**: the flag rule verbatim, what the cost figure does and does not bound, and gates visible in the header (MAINNET READ-ONLY, UNAUDITED).

## 3. Surface choice

**Web app only (`web/`, Vite + React + TS strict + Tailwind v4), no docs site.** Reason: the value is the visual join of pool → reserve → oracle → depth → borrowable, which a dashboard shows well. The developer-facing material is the CLI, README, SPEC and JSON Schema, which are short enough that a separate Astro site would duplicate them. A docs site can be added at launch if the CLI is published (DEPLOY.md lists it as optional).

Live mode in the browser: **not in the MVP**. The scan needs ~60 read requests per pool through rate-limited public endpoints, so a live mode would either hammer public RPC or show partial data. The dashboard says "recorded mainnet capture" everywhere, and DEMO.md shows how to re-run the scan live from the CLI.

## 4. Tasks

| # | Task | Ticket |
|---|---|---|
| 1 | AMM depth: classic pools (Horizon) + Aquarius constant-product pools (on-chain reserves), CP cost-to-move maths with fee, per-venue breakdown, combined cost = sum across arbitrage-linked venues; stable/concentrated listed as not modelled | LRL-015 |
| 2 | Validate the CP maths against Aquarius's own `estimate_swap` (recorded simulation) in a test | LRL-015 |
| 3 | Reserve symbols in the report (`symbol` from the SAC `name()`) | LRL-020 (new) |
| 4 | In-run request memo in `Fetcher` (fewer duplicate reads on a full-fleet capture) | LRL-020 |
| 5 | Full-fleet record (all discovered pools, one pool per run) and fleet replay | LRL-017 |
| 6 | Schema + Markdown renderer updated for venues and symbols; tests | LRL-015 |
| 7 | `pnpm demo:data`: replay the fleet + run the backtest through `classify`, write `web/src/data/demo.json` with provenance | LRL-021 (new) |
| 8 | `web/` dashboard built on the kit design foundation (accent LRL, hue 207) | LRL-021 |
| 9 | DEMO.md, PITCH.md, DEPLOY.md, README status table, TASKS statuses | LRL-021 |

## 5. Explicitly left out (and why)

- **Aquarius stable-swap and concentrated-liquidity cost maths**: stable pools need the StableSwap invariant with the pool's `A`, and concentrated pools need tick-level liquidity. Both are listed per reserve as "present, not modelled", so the combined figure stays a labelled lower bound. Ticket LRL-022.
- **Sushi V3 and Soroswap**: Sushi V3 is concentrated (same tick-data problem). Soroswap is not among the venues the Reflector connector reads (ARCHITECTURE decision 3). Both are left out and the omission is stated. Ticket LRL-022.
- **Multi-hop depth** (for example USTRY/XLM pools reached through XLM/USDC): only direct pairs against the quote asset are counted; stated as a lower-bound reason.
- **Feed volume-weighting window**: still not modelled; the caveat stays.
- **Historical c_factor reconstruction (LRL-016)**: needs archive history beyond the RPC window. The backtest keeps its cited estimate, labelled [E] in the UI.
- **AMM depth at the incident ledger**: Horizon does not serve historical pool reserves. The backtest is SDEX-only and says so.
- **Templar/Precept forks (LRL-018)**: no official mainnet market yet.
- **Browser live mode**: see section 3.
- Hosting, publishing and deployment: later phase (DEPLOY.md).

## 6. Outcome (2026-11-08)

- Done: tasks 1-9 above (LRL-015, LRL-017 narrowed, LRL-020, LRL-021). `pnpm check` exit 0 (29/29 tests),
  `pnpm --dir web build` exit 0, `pnpm demo:data` byte-identical across runs [V].
- Changed from plan: full-fleet discovery could not use stellar.expert (HTTP 402 on 2026-11-08), so the
  fleet is 8 pools from backstop reward zones and Blend's published list; full enumeration is LRL-023.
- Found during the work: five v1 pools use oracle builds the tool does not read (LRL-024), and seven of
  eight pools are on ice or frozen; a `borrowingEnabled` field now marks their exposure as latent.
- UI skills used: design-taste-frontend, high-end-visual-design, dataviz (palette slots 1-3 validated in
  both modes; slot 3 light contrast warning handled with direct labels and the table view). Kit
  `design/DESIGN.md` governed specifics (motion 2, no entry animations, provenance chips everywhere).

## 7. Audit fixes (2026-11-08, independent audit)

- Backtest hero no longer shows a cent-precise figure from an invented ask ladder. The only cited fact
  (Rekt: fewer than 5 USTRY of asks) is used as an upper bound: cost "under $7.93", ratio "over 1,369,000x",
  no ledger pinned. `src/backtest.ts::runBacktest` is shared by the test and `pnpm demo:data`.
- The $10,857,337 figure was an unsourced conversion; the fixture now carries the reported total
  (~$10.86M), tagged [E], named "value borrowed in the incident (proxy for borrowable)".
- Cost-to-move is no longer called a lower bound on manipulating the oracle (RISKS #1); wording corrected
  in UI, PITCH, DEMO, README, SPEC, report.md.
- `crossSourceMedian` is tri-state (`null` = oracle build not read, shown as Unknown; flag shown as
  "Assumed, not read"). Schema updated; replay test asserts it.
- Risk-map dots: keyboard activation, visible focus ring, overlapping dots listed in one tooltip. Mobile
  gate row wraps. Favicon and LICENSE added. Lint now covers test/ and web/src. "Found via" shows the
  discovery path. PITCH/README novelty claims scoped to the dated prior-art search.
- Still open: LRL-024 (v1 oracle builds), LRL-025 (feed weighting across venues), LRL-022, LRL-023, LRL-016.
