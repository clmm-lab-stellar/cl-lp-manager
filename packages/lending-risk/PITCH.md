<!-- SPDX-License-Identifier: Apache-2.0 -->
# Lending Risk Lab: one-page brief

Tags: [P] primary source or on-chain read, [S] secondary source, [V] verified in this project, [E]
estimate with method. Figures dated; recorded captures are not live data.

## Problem

On **2026-02-22** the YieldBlox DAO pool on Blend v2 lost about **$10.2M to $10.97M** [S: Rekt,
Blockaid, BlockSec]. Its oracle adapter priced USTRY from one feed with no cross-source median and no
liquidity floor. The USTRY/USDC order book held fewer than 5 USTRY of asks near $1.06 [S: Rekt], so a
trade of a few dollars printed about $106.74 [P: Keel on-chain evidence] and the pool lent about $10.86M
against the inflated collateral [P: DK27ss on-chain trace].

The exposure was readable on-chain beforehand: oracle configuration, market depth and pool liquidity are
all public. Our prior-art search (2026-11-03, see PRIOR-ART.md) found no tool that joined them per pool and per reserve as a routine check.

## What it does

A read-only scanner for Blend lending pools on Stellar mainnet. For every reserve it reads the pool's
oracle configuration (sources, median, staleness, deviation bound) and measures what it costs to push
the price +50% across the **SDEX order book, classic AMM pools and Aquarius constant-product pools**. It
weighs that cost against the value borrowable against the reserve, then flags reserves that are cheap or
thin to move behind an oracle with no median or bound. Output: `report.json` (JSON Schema),
`report.md`, and a static dashboard. It never signs or submits a transaction.

## Who it is for

Blend pool operators and risk curators setting oracle and collateral parameters; Stellar ecosystem
risk teams (SDF, auditors, oracle providers); depositors and analysts sizing exposure before they
supply.

## Working today (measured, not projected)

| Figure | Value | Source |
|---|---|---|
| Pools scanned / reserves assessed | 8 / 29 | [V] recorded mainnet capture, ledger 65,367,757, 2026-11-08 |
| Value supplied across those pools | $152.2M ($151.9M in Fixed v2) | [V] same capture, oracle prices |
| Reserves flagged manipulable today | 0 | [V] same capture |
| Pools accepting new borrows | 1 of 8 (others on ice or frozen) | [V] same capture |
| Oracle cross-source median on the Blend-aggregator pools | none (1 source each) | [V] same capture |
| Oracle cross-source median on the 5 v1 pools | unknown: those oracle builds are not read yet (LRL-024) | [V] same capture |
| Cost to push USTRY +50% today | $508,020 estimate across modelled venues ($260,126 SDEX + $247,891 Aquarius) | [V][E] same capture |
| Cost to push XLM +50% today | $1,322,331 estimate across modelled venues ($473,242 of it on the SDEX) | [V][E] same capture |
| AMM maths against the pool's own quote | 0.38 stroop difference | [V] recorded simulation, ledger 65,367,761 |
| 2026-02-22 YieldBlox config | flagged manipulable; cost under $7.93 (upper bound from the reported <5 USTRY of asks) vs about $10.86M borrowed in the incident | [E] reconstruction from cited reports, no ledger snapshot, three inputs estimated |
| Tests | 29 offline tests, deterministic replay | [V] `pnpm check`, 2026-11-08 |

## Why Stellar

Blend pools are deployed from public factories, each with the oracle its creator chooses [S: Blend
docs], so oracle quality varies pool by pool. Every input the check needs is readable without
permission: Soroban contract state by simulation, SDEX order books and classic AMM pools on Horizon,
Aquarius reserves on-chain. Reflector's feed weighs SDEX trades and AMM reserves (Aquarius, Sushi,
classic pools) [P: reflector-stellar-connector v4.3.0 source]; this tool measures the SDEX, classic and
Aquarius constant-product parts of that today, so its cost follows what the oracle sees, as a lower
bound.

## Prior art (no novelty claim)

Stenion scores oracle freshness and bounds per market; Keel measures SDEX depth and manipulation cost
for single assets; safe-oracle and Oracle Shield are on-chain guards. This project's slice is the join:
pool oracle config × depth behind each feed × value borrowable, per reserve, across pools, with a
backtest. Search and dates: PRIOR-ART.md.

## Roadmap

1. Fleet-wide pool discovery from an archive event index (LRL-023). Today: 8 pools from backstop
   reward zones and Blend's own list, because the public event index now charges.
2. Remaining venues: Aquarius stable-swap and concentrated, Sushi V3, multi-hop (LRL-022).
3. Read v1-era oracle builds (LRL-024); recover the incident collateral factor (LRL-016).
4. Scheduled public scans with history; alerts when a reserve crosses the line.
5. Templar/Precept fork pools once an official mainnet market exists (LRL-018).

## Risks and gates

- Costs are **estimates of moving every modelled venue +50%**, not floors on manipulating the oracle: the feed's weighting is not modelled, so one venue alone may be cheaper to move (RISKS #1). Order books are spoofable; a flag means investigate, not proof.
- Discovery is a subset today (see roadmap 1).
- Gates: MAINNET READ-ONLY (never signs; G-VALUE closed), UNAUDITED method, no outreach to pool
  operators by agents (G-OUTREACH), no novelty claim (G-NOVELTY).

## What launch needs

- Static hosting for `web/dist` (no backend), plus a scheduled job to re-capture and rebuild.
- Publish the CLI as an npm package (`@sik/lending-risk-lab`), optionally a GitHub Action.
- An archive event source (or own indexer) for full pool discovery.
- An independent review of the method and thresholds before anyone acts on flags.
- Details: DEPLOY.md.
