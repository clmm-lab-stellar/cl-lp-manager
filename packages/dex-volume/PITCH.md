# defillama-adapters: Stellar DEX volume, measured

<!-- SPDX-License-Identifier: Apache-2.0 -->

One-page brief, 2026-11-08. Tags: [P] primary source, [V] verified by running code here, [E] estimate, [U] unverified.

## Problem

Investors and analysts compare chains on DefiLlama. On 2026-11-03, DefiLlama listed TVL for Stellar DEX ($14.5M), Sushi Stellar ($15.6M), Stellar AMM ($8.3M) and Phoenix DeFi Hub ($47k), but no trading volume for any of them; its Stellar DEX volume page listed only Allbridge Classic, LumenSwap, Scopuly, Soroswap AMM, Aquarius and Defa [P: `api.llama.fi/protocols`, `api.llama.fi/overview/dexs/stellar`, read 2026-11-03, SOURCES.md]. No volume adapter for the four venues existed or was pending in `DefiLlama/dimension-adapters` at commit c0bbb1a8 [P: PRIOR-ART.md]. The protocol's own order book, the largest of the four venues in both hours where all four were captured, is invisible in the volume rankings.

## What it does

- Four volume adapters shaped like DefiLlama's interface (`FetchOptions` in, `dailyVolume` out): Stellar DEX order book and Stellar AMM from Horizon trades, Sushi Stellar and Phoenix from Soroban contract events.
- A replayable harness: every request is cached with its URL and fetch time; fixture sets replay offline in tests.
- Upstream-shaped PR drafts with review answers, kept unposted for the team.
- An investor dashboard showing every measured figure with its capture, ledger range and date.

## Who it is for

Venue teams and the Stellar ecosystem that want Stellar volume represented on DefiLlama; analysts who need a reproducible measurement of Stellar DEX activity.

## What works today (real numbers only)

| Measurement | Figure | Tag |
|---|---|---|
| Pipeline vs Horizon's own trade aggregation, XLM/USDC, 24 h to 2026-11-03 22:15 UTC | 46,640 = 46,640 trades; 617,795.68 USDC on both sides (0.00%) | [V] |
| Same pair vs Stellar Expert market stats | -1.21% trades, -6.92% volume; gap not explained yet (DLA-017) | [V], cause [U] |
| Stellar DEX, 2026-11-07 12:00-13:00 UTC | $20,471 counted (8,599 of 10,111 trades) | [V] local USD |
| Stellar AMM, same hour | $5,471 counted (43,699 of 93,776 pool trades had a USDC/EURC/XLM leg) | [V] local USD |
| Sushi Stellar, full UTC day 2026-11-07 | $22,432.61 (240 of 245 swaps, 68 pools) | [V] local USD |
| Phoenix DeFi Hub, full UTC day 2026-11-07 | $62.39 (38 swaps) | [V] local USD |
| Issuer mint/redeem excluded, SDEX 2026-11-02 12:00-13:00 UTC | $3.26M of a naive $3.29M was the USDC issuer account trading 1:1 against USDCAllow (issued by another account; what it is: unverified) | [V] |
| Browser classifier vs adapter rules | equal on 42,800 recorded trades | [V] test |

Local USD prices USDC at $1 and XLM/EURC at the window's SDEX VWAP against USDC; DefiLlama's own pricing will differ. Windows are single hours or days, not a time series: no daily trend is claimed.

## Why Stellar

Stellar has a protocol-level order book and AMM whose trades are public through Horizon, and Soroban venues emit swap events readable over RPC. That makes volume measurable without any venue's private API, and checkable against Horizon's own aggregation, which is what we did.

## Roadmap

1. Validate the two Dune queries for Sushi Stellar and Phoenix on three days each (DLA-010, needs a Dune account).
2. Team opens the Stellar DEX + AMM PR (ready), then Sushi and Phoenix after step 1.
3. Wash and self-trade review of bot-dominated pairs before listing (DLA-013).
4. Fee dimensions (DLA-015), long-history source decision (DLA-016), explain the Stellar Expert gap (DLA-017).
5. Refresh the Soroban pool snapshot from a full-history source (DLA-025).

## Risks and gates

- Stellar Expert's contract-events endpoint returned HTTP 402 on 2026-11-08 [V]. Local pool discovery now uses a snapshot plus RPC and stops working once the snapshot leaves RPC retention (about 2026-11-10 [E]) until refreshed. The upstream drafts use Dune and are not affected.
- Dune SQL has never run [U]; Horizon drafts are tested only through local shims, not upstream's runner.
- Request cost: one hour of Stellar AMM took 469 Horizon pages on 2026-11-07; DefiLlama may prefer a warehouse source.
- Phoenix volume is small; maintainers may decline that listing.
- Gates: read-only against mainnet, no keys (G-VALUE, G-SECRETS); nothing posted (G-OUTREACH); no novelty claim beyond "no volume adapter existed at c0bbb1a8" (G-NOVELTY). Not affiliated with DefiLlama.

## What launch needs

- A static host for `web/dist/` (no server, no env vars).
- A Dune account holder to run DLA-010.
- The team's decision to open the upstream PRs; no npm or crates package is planned.
- No audit is needed for value safety (nothing holds or moves value); a methodology review is recommended before PRs.
