<!-- SPDX-License-Identifier: Apache-2.0 -->
# Prior art (whole project)

Last re-checked 2026-11-27 (GitHub API reads and live endpoints; full notes with every URL in `research_notes/Liquidity and lending risk market analysis/module_competitors.md` and `platform_competitors.md`). Each module's own `packages/<module>/PRIOR-ART.md` keeps its earlier, narrower check. No "first" or "novel" claim is made anywhere (G-NOVELTY). Ideas are cited; no code is copied from any project below (G-LICENCE).

| Project | What it does that overlaps | Licence | Last activity seen | Overlap with |
|---|---|---|---|---|
| **Damper** (`Dampper/damper-backend`, `-frontend`, `-contracts`) | Per Blend V2/V2.1 reserve: cost to fake the oracle price vs what could leave the pool; keeper, alerts, dashboard, a testnet guarded oracle. SDEX order book only (no AMM or Soroban pools), reads Horizon, misses pools older than about 7 days; roadmap lists AMM-aware depth and historical pool discovery. | Apache-2.0 | 2026-11-27 (created 2026-11-17) | lending-risk: direct |
| **Keel** (`Keel-Official`) | Depth per asset on SDEX plus classic AMM; published a Blend v2 pool census on 2026-11-04 (12 pools). Its `maxSafeCollateral` values were not verified. | none (backend) | 2026-11-27 (recordings branch) | lending-risk: partial |
| **Stenion** (`stenion-lab/stenion`) | Grades oracle configuration; "market-depth-aware oracle scoring" still unshipped on its roadmap. | MIT | 2026-10-07 | lending-risk: oracle-setup half |
| **StellarIndex** (`Stellar-Index/StellarIndex`) | Free, Horizon-free data platform from Galexie ledgers: SDEX order book and OHLC, Blend pool data (reserves, config history, bad debt, liquidations), divergence and anomaly checks, a model-derived AMM depth table. On-chain SDEX history from March 2026, not since inception. | Apache-2.0 | 2026-11-27 | lending-risk and dex-volume: data source and partial overlap |
| **SDF `stellar/sdex-orderbook`** (private) | Swap quotes for Freighter's backend since 2026-11-06 (`stellar/freighter-backend-v2#182`). | private | 2026-11-06 | none for risk; the reason `sdex-orderbook` (ours) stays out of this product |
| **SDF Hubble** (BigQuery `crypto-stellar`) | Public warehouse of ledger data: offers by ledger, pool snapshots, contract data, events, Reflector prices. We read it (M4); we do not compete with it. | public data | — | history data source |
| **Risk DAO** (Risk Level Index, Nov 2023) | DEX liquidity and volatility against a debt cap; EVM only. | none | 2024-08-05 (`bad-debt-leaderboard`) | method idea (cited) |
| **Peridot Finance** | Mainnet keeper-rebalanced Aquarius CL vaults; a 2026-11-11 study of Aquarius CL fees that says per-position fees need tick-level reconstruction it did not do. | none | 2026-11-26 (branches) | cl-backtest: vault (closed slot); its fee tables are a free external check |
| **YARV** (`synt-tech/rebalancing_vault`) | Testnet DeFindex rebalancing vault. | none | 2026-10-26 | cl-backtest: vault only |
| **DefiLlama** dimension adapters | Staff wrote `dexs/curve-stellar` on 2026-11-25; no SDEX, classic AMM, Sushi Stellar or Phoenix volume as of 2026-11-27. | not re-checked here (read via the GitHub API only, never cloned) | 2026-11-25 | dex-volume: our drafts target this repo |
| **Euler oracle tools, Chaos Labs uniswap-v3-oracle-cli** | EVM cost-to-manipulate calculators; both archived (`research_notes/engineering/risk_engineering_practices.md`). | MIT / none | archived | method idea (cited) |

## What is left that none of the above does, as of 2026-11-27

- Depth behind a price across every venue the feed reads (SDEX, classic AMM, Aquarius constant-product, stable and concentrated, Sushi concentrated), validated against each pool's own quote.
- The same scan at any past ledger, for every Blend pool and fork, with how long each reserve was cheaper to attack than to lend against.
- An open concentrated-liquidity backtester with measured Stellar fee volume.

These are statements about what our searches found, not claims that nobody else has built them. Re-check before every public post (ENGINEERING section 4, claims audit).
