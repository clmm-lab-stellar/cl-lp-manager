# lending-risk-lab

> Since 2026-12-08 this is a package of [cl-lp-manager](../../README.md). Tests today: 32, run by the root `bash scripts/check.sh` (also in CI on every push). The status table below is from 2026-11-08 unless a row says otherwise.

A **read-only oracle-manipulability scanner** for mainnet Blend (v1 / v2 / v2.1) and Blend-fork
lending pools on Stellar. For every pool it enumerates the reserves, reads the oracle configuration
behind each one, measures the liquidity behind that feed on the **SDEX order book, classic AMM pools
and Aquarius constant-product pools**, and flags reserves where the price is cheap or thin to move
relative to the value borrowable against them. A static web dashboard (`web/`) presents the result.

Motivated by the **YieldBlox DAO pool drain of 2026-02-22** ($10.2M–$10.97M): the pool's
Reflector→Blend oracle adapter returned the latest price with no cross-source median and no liquidity
floor, so a trade of a few dollars on a near-empty USTRY market inflated collateral ~100× and unlocked
the pool. This tool finds that class of exposure before it is exploited.

It **never signs or submits a transaction** and never runs a manipulation. Mainnet access is
read-only (RPC simulation + `getLedgerEntries`, Horizon order-book and liquidity-pool GETs, the
Aquarius public pool list for discovery).

Ticket prefix: `LRL`. Package: `@sik/lending-risk` (private; was `@sik/lending-risk-lab`). TypeScript, Node ≥ 22.18.
MVP docs: [`MVP-PLAN.md`](MVP-PLAN.md), [`DEMO.md`](DEMO.md), [`PITCH.md`](PITCH.md), [`DEPLOY.md`](DEPLOY.md).

## Status (2026-11-08)

| Part | State | Measured? |
|---|---|---|
| Pool discovery | **works, narrowed** | backstop reward zones (on-chain) + Blend-published pools: 8 pools. Factory-wide enumeration via stellar.expert events is **unavailable** (HTTP 402 on 2026-11-08), LRL-023 |
| Pool read: status, reserves, c/l factor, caps, oracle (v1 by storage, v2 by getters) | **works** | yes, 8/8 pools at ledger 65,367,757 [V 2026-11-08] |
| Oracle resolution: Blend aggregator + Reflector | **works** | yes |
| Oracle resolution: v1-era oracle builds (v1 aggregator with block/unblock, FxDAO proxy, ReflectorFusion) | **not read** | flagged `ORACLE_NOT_LEGIBLE`; `crossSourceMedian` is `null` (unknown), shown as Unknown, and the flag rule treats it as absent (conservative), never as a finding (LRL-024) |
| SDEX depth + cost-to-move (Horizon order book) | **works** | yes |
| AMM depth: classic CAP-38 pools (Horizon) + Aquarius constant-product (on-chain reserves) | **works** (LRL-015) | yes; CP maths matches the Aquarius pool's own `estimate_swap` to 0.38 stroop (recorded, ledger 65,367,761) |
| AMM depth: Aquarius stable / concentrated, Sushi V3, Soroswap, multi-hop | **not modelled** | listed per reserve, never counted (LRL-022); totals count modelled venues only |
| Manipulability flag per reserve (one rule, `model.ts::classify`) | **works** | yes |
| Pool lending state (on ice / frozen = latent exposure) | **works** | yes |
| `report.json` (+ JSON Schema) and `report.md`, reproducible from fixtures | **works** | replay is deterministic, 0 live requests |
| `scan` CLI (live / record / replay), `capture` script | **works** | yes |
| Backtest: the 2026-02-22 YieldBlox config is flagged | **works** | test asserts it (`src/backtest.ts`, same code as the dashboard); cost is an upper bound from the reported <5 USTRY of asks, no ask ladder invented; three inputs are estimates [E] |
| Web dashboard (`web/`, static build) | **works** (LRL-021) | data from `pnpm demo:data` (replay of committed fixtures) |
| Templar/Precept fork pools | **N/A today** | no official Precept mainnet market yet (PRIOR-ART) |

Post-audit (2026-11-08): backtest hero is now an upper bound with no invented ladder; cost wording no longer claims a floor on oracle manipulation; unread oracle builds show median as Unknown. Still open: LRL-024, LRL-025, LRL-022, LRL-023, LRL-016 (see TASKS.md).

Verified 2026-11-08: `pnpm check` (lint, typecheck, 29/29 tests, offline) and `pnpm --dir web build`
both pass. Fixture set: `fixtures/mainnet/` (254 recorded answers, 8 pools, ledger 65,367,757,
captured 2026-11-08 07:57–08:00 UTC, provenance in `fixtures/mainnet.provenance.json`). The 2026-11-03
SDEX-only capture is kept in `fixtures/mainnet-2026-11-03/` (replay with `--no-amm`).

**Today's result** [V, recorded 2026-11-08]: 8 pools, 29 reserves, **0 flagged**. One pool (Fixed
v2.1) accepts new borrows; the other seven are on ice or frozen. AMM depth matters: pushing XLM +50%
costs ≥ $1.32M across venues versus $473k on the SDEX alone; USTRY ≥ $508k versus $260k.

**Not checked / not claimed:** exact historical reserve parameters at the incident ledger (the backtest
uses a cited estimate for USTRY's `c_factor`, LRL-016); AMM depth at the incident ledger (Horizon serves
no historical pool reserves, so the backtest is SDEX-only); the off-chain Reflector node consensus; the
feed's volume-weighting window.

## Prior art, in one line

Overlapping tools exist (Stenion scores per-market oracle freshness + whether a bound exists; Keel
measures SDEX depth and manipulation-cost for single assets; safe-oracle / Oracle Shield are on-chain
guards). **Our search (2026-11-03) found none that publishes a per-pool, per-reserve manipulability scan that
joins the pool's oracle config to the depth behind each feed and the value borrowable against it. The
scope of that search was every mainnet Blend pool; this tool today scans 8 of them.** That join is this project's slice. Full search with dates in [`PRIOR-ART.md`](PRIOR-ART.md).
No "first/novel" claim is made (gate G-NOVELTY).

## Run

```bash
pnpm install

# Rebuild the dashboard data + sample report offline (no network):
pnpm demo:data          # writes web/src/data/demo.json, out/report.json, out/report.md

# The dashboard:
pnpm --dir web install --frozen-lockfile && pnpm --dir web build && pnpm --dir web preview

# Live scan of the discovered mainnet pools (read-only, rate-limited):
pnpm scan --mode live

# Re-record the fleet fixtures (read-only, one pool at a time, writes fixtures/mainnet):
pnpm capture --fixtures fixtures/mainnet
node scripts/amm-validation.ts --mode record     # the Aquarius estimate_swap cross-check
```

CLI flags: `--mode live|record|replay`, `--fixtures DIR`, `--pools C...,C...` (omit to discover),
`--discover backstops|events` (default backstops; `events` needs stellar.expert, currently HTTP 402),
`--no-amm` (SDEX only), `--move-pct 0.5`, `--thin-ask-usd 25000`, `--cheap-usd 1000`,
`--wide-stale-s 600`, `--horizon URL`, `--rpc URL,URL`, `--out-json`, `--out-md`.

## Check

```bash
pnpm check      # lint + typecheck + test
pnpm lint       # SPDX headers + ticket ids
pnpm typecheck  # tsc --noEmit
pnpm test       # node --test (offline; replay uses committed fixtures)
pnpm --dir web build   # tsc --noEmit + vite build of the dashboard
```

## What a flag means, and its limits

A reserve is flagged **manipulable** when it is usable collateral (`enabled && c_factor > 0`), there is
value borrowable out of the pool's other reserves, its price is **cheap or thin to move** across the
measured venues, **and** the oracle lacks a cross-source median or an armed deviation bound. Every cost
figure is an estimate `[E]` of pushing every modelled venue +50% (direct pairs only; unmodelled AMM
pools, multi-hop routes and the feed's volume-weighting window are left out). It is not a floor on
manipulating the oracle: a feed that weights one venue heavily could be moved more cheaply than the
sum (RISKS #1). Order books are spoofable;
treat a flag as a prompt to investigate, not a proof. A pool that is on ice or frozen cannot lend, so
its exposure is reported as latent. See [`SPEC.md`](SPEC.md) §4 and [`RISKS.md`](RISKS.md).

The backtest proves the **pre-remediation** 2026-02-22 YieldBlox configuration would have been flagged
by the same rule the live scan runs; today the pool is on ice and USTRY's collateral factor is 0.

Licensed Apache-2.0. The user commits; agents do not.
