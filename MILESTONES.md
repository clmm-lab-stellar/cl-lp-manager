<!-- SPDX-License-Identifier: Apache-2.0 -->
# Milestones

Date: 2026-11-27, revised 2026-12-08. Home: this repository (`clmm-lab-stellar/cl-lp-manager`), chosen by the user on 2026-12-08. Merged in: `lending-risk-lab` (the risk scan, the core of the product) and `defillama-adapters`. `sdex-orderbook` stays its own project (maintenance mode, used once as a cross-check). Name of the product: still open; the repository keeps its name until the user decides.

Three parts. **Part 0** is what the market research says and the go-to-market strategy that follows from it (written 2026-11-27; the 2026-12-08 changes are listed at its top). **Part 1** takes the project to a working MVP in 11 milestones. **Part 2** is how the project is built after the MVP.

Status words: `done` (committed, checks green, evidence linked), `in progress`, `blocked(<reason>)`, `planned`. Sizes are effort, not dates: S about 1 day, M 2-3 days, L about a week. Every milestone ends with the full check (`bash scripts/check.sh`) green, its evidence in `work/<ticket>/`, one commit, and a short public update with a real capture (draft only; the user posts).

Gates carry over from all four projects and never relax:
- **Read-only mainnet.** Nothing signs or submits a mainnet transaction. Only the RPC methods in the read-only allowlist (today `packages/lending-risk/src/http.ts::READ_ONLY_RPC`) may be called.
- **G-VALUE.** The CL vault and its demo pool and oracle stay testnet-only, unaudited, demo-only, and are retired (kept green, no new work). Throwaway keys made at runtime, never written.
- **Paid data.** Agents never pay. Hubble (BigQuery) queries run under the user's own Google Cloud login, never stored here; each result is recorded once as a fixture with its query text, date and bytes billed.
- **No invented numbers.** Every figure comes from a recorded capture with provenance and carries a provenance chip in the UI. Cost to move a price is an estimate `[E]` of moving every modelled venue, never a floor on manipulating an oracle.
- **G-NOVELTY.** Never "first" or "novel". Damper, Keel, Stenion, StellarIndex and Risk DAO's SmartLTV are prior art (research notes).
- **G-OUTREACH.** All messages, PRs and applications are drafts. The user sends them. DefiLlama upstream code is read through the GitHub API only, never cloned or run.
- **G-LICENCE.** Apache-2.0. Code ported from go-stellar-sdk stays attributed in `NOTICE`. No code copied from Damper, Keel, Peridot, YARV or DefiLlama; ideas are cited.
- **G-SECRETS.** No keys anywhere.

## Part 0: Market and go-to-market

**Changed on 2026-12-08** (the research below is kept as written):
- SDF's Hubble warehouse covers SDEX offer history, pool snapshots, contract state and events by ledger (`research_notes/hubble_history_check.md`, assumed usable). History comes from Hubble, not from `sdx`. The `sdx` rows below (any-ledger depth engine, Horizon-shaped endpoints, nightly Horizon diff) leave this plan; `sdex-orderbook` stays a separate project in maintenance mode.
- Positioning item 4 ("for a builder leaving Horizon") and the `stellar-docs` order-book PR are dropped from this product.
- Stellar Expert is replaced by Hubble for discovery, events and volume cross-checks, and by public RPC for live reads.

Full notes, every fact with a URL and date: [`research_notes/Liquidity and lending risk market analysis/`](research_notes/Liquidity%20and%20lending%20risk%20market%20analysis/): `platform_competitors.md`, `module_competitors.md`, `market_sentiment.md`, `gtm_evidence.md` (all 2026-11-27). Headline numbers below were re-checked against their sources on 2026-11-27.

### What the research found

| Finding | Source note | What it changes |
|---|---|---|
| **A direct, open twin of the base project appeared on 2026-11-17.** Damper (`Dampper/damper-backend`, Apache-2.0, commits daily) scans every Blend V2/V2.1 reserve for "how much could leave the pool, and what would it cost to produce that price". It adds a testnet guarded oracle, a keeper, alerts and a dashboard. Its limits, in its own README: it reads only the SDEX order book (no AMM or Soroban pools), reads Horizon, and misses pools older than about 7 days. Its roadmap lists "AMM-aware depth" and "historical pool discovery" as next. | platform, module | Our lead is no longer "nobody does this". It is **depth on every venue the price reads, at any ledger, with measured volume**. Those differences are weeks from closing, so the MVP builds them first (M7-M11). |
| **Reflector's price feed now reads AMM pools.** Its connector added "Aqua and SushiSwap pools support" on 2026-10-09 (release 4.3.1 on 2026-11-06). | platform | Depth behind a feed now includes Aquarius and Sushi concentrated pools. cl-lp-manager's CL maths becomes part of the risk scan (M9), not a side project. |
| **Keel moved toward pools.** On 2026-11-04 it published a Blend v2 pool census (12 pools, none active). It already measures SDEX plus classic AMM depth per asset. Stenion scores oracle setup but has had no commits since 2026-10-07. | platform, module | Three small teams are each one step from the full join. Speed and evidence matter more than features. |
| **SDF runs a private `stellar/sdex-orderbook` service.** Freighter's backend has asked it for swap quotes first, with Horizon as fallback, since 2026-11-06 (`stellar/freighter-backend-v2#182`). StellarIndex (Apache-2.0, free) serves an order book and OHLC built from ledger data, but no paths. | module | Do not compete on wallet quotes or `/paths`. `sdx` becomes our **Horizon-free, any-ledger depth engine** for the risk scan (M8, M11), with Horizon-shaped endpoints as a public extra. The name `sdex-orderbook` clashes with SDF's repo, so the merged project needs another name. |
| **DefiLlama still shows no volume for SDEX, the classic Stellar AMM, Sushi Stellar or Phoenix** (checked 2026-11-27). Stellar adapters are merged within 0-2 days. But DefiLlama staff wrote `dexs/curve-stellar` themselves on 2026-11-25. | module, gtm, sentiment | Cheapest public win, and it can be taken by someone else. The DefiLlama drafts are refreshed straight after the move (M9 runs early). |
| **Stellar Expert's whole API now charges per call** (x402, 0.002-0.1 USDC per call, or $40-$340 a month). It broke pool discovery for lending-risk-lab and defillama-adapters, and history capture for cl-lp-manager. | platform, gtm | One lake-based event index replaces it for all three (M7). It also sets a price anchor for Stellar data. |
| **Stellar DeFi is small and shrank this quarter.** Stellar TVL $186.7M (21st chain), Blend V2 $96.8M (peak $173.1M on 2026-10-01), $32.0M borrowed. DEX volume $53.5M over 30 days, about 99% Aquarius. Stablecoins on Stellar $406.9M. | sentiment | Sell to the few buyers with money, not to "the market". |
| **The buyers with money are curators.** DefiLlama lists Gami Labs as a "Risk Curator" with $34.6M on Stellar, its largest chain. Upshift vaults hold about $82M on Stellar (Sentora USDC $45.9M, Gami earnUSDC $32.1M). Neither publishes Stellar risk tooling. | platform, gtm | First users to court: Sentora and Gami. Which Blend pools their vaults lend into is not yet verified. Check before any outreach. |
| **Pools are being re-created now, and oracles are fixed at creation.** The Comet backstop incident (August 2026) put all Blend V2 pools on ice; V2.1 went live 2026-09-30; a BLNT V3 fork went live 2026-11-01 "awaiting independent security review". Blend's docs: "Oracles CANNOT be changed after a pool is created". | sentiment, gtm | The scan is most useful at pool creation. Cover v2.1 and fork pools (M10) and show the scan as a pre-launch check. |
| **SDF asks for this work in writing.** Its DeFi security standards (2026-07-20) ask for multi-source price checks and liquidation tests against "the liquidity that would realistically be available". | sentiment | Frame the product as that check, done in the open. |
| **The big risk firms are leaving DAO retainers, not entering Stellar.** Chaos Labs left Aave on 2026-04-06 after running it at a loss; Gauntlet moved to vault curation. LlamaRisk asked Aave for $3.5M a year. Blend's borrowers paid about $4.16M of interest in a year in total. | platform, sentiment | A Stellar risk retainer will not pay. The model is grants first, then small curator subscriptions (business model below). |
| **The attack class is steady, not surging.** DefiLlama lists 43 oracle-manipulation incidents in 2026 ($75.6M) against 18 in 2025, but the share of all incidents is flat at about 12%. Five 2026 lending drains used a thin collateral market on a mid-size chain (about $50.6M together, YieldBlox included). | sentiment | Say "a known, repeating failure", never "surging". |
| **Today there is little to flag.** Our 2026-11-08 scan flagged 0 of 29 reserves; only 1 of 8 pools accepted new borrows. | sentiment | Lead with history and coverage (how often a reserve was cheaper to attack than to lend against), not with today's alarms. |
| **CL backtesting is still open.** Peridot never shipped its planned backtester; its 2026-11-11 study says per-position fees need the tick-level reconstruction it did not do. | module | Keep the backtester as research and an input to depth. Do not market the vault (cl-lp-manager's own verdict). |

### Positioning

**One line:** see how much it really costs to move a Stellar price, on every market behind it, before you lend against it.

What a person gets, in order:

1. **For a lender, curator or pool creator:** for every collateral asset in every Blend pool, the cost to push its price compared with what could be borrowed against it, measured on every venue the price feed reads (SDEX order book, classic AMM, Aquarius, Sushi), today and at any past ledger.
2. **For anyone watching Stellar DeFi:** real trading volume per venue, the same numbers DefiLlama will show once the adapters are merged.
3. **For a liquidity provider:** what a concentrated-liquidity range would have earned on real Aquarius and Sushi history, after costs.
4. **For a builder leaving Horizon:** order books and trade aggregations rebuilt from ledger data, answering exactly as Horizon does, self-hosted.

Against the nearest rivals: Damper and Keel read today's SDEX book (Keel adds classic AMM). We read every venue the feed reads, at any ledger, from ledger data, with measured volume and history. Wording rule for every surface: lead with what a person gets, never with the stack.

### Who it is for (in order of evidence)

1. **Vault curators on Stellar** (Sentora, Gami Labs on Upshift; DeFindex curators). About $130M of Stellar deposits; their job is choosing where to lend; no vendor sells them Stellar depth data.
2. **Blend pool creators and Blend fork teams** (Script3/Blend, Fixed v2.1, Etherfuse, BLNT V3, Templar Precept). Pools are being re-created and oracles cannot be changed afterwards.
3. **SDF and oracle teams** (Reflector, RedStone integrators). SDF's security standards ask for depth-aware checks; Reflector now reads pools and has no public risk view.
4. **Stellar data users** who need SDEX/AMM/Sushi/Phoenix volume (DefiLlama readers, analysts) and Horizon `/order_book` / `/trade_aggregations` users after Horizon (StellarRoute, Stellar Pathfinder, StellarTerm).

### Channels and order (all drafts; the user sends)

1. **DefiLlama volume PRs** for Stellar DEX and Stellar AMM, then Sushi Stellar (and Phoenix if the user chooses). Public, third-party-reviewed, fast.
2. **A free public weekly scan page** of every Blend pool, including the v2.1 and fork migrations, every number dated and marked as an estimate.
3. **Upstream doc PRs:** a depth check added to Blend's `docs-v2` "selecting an oracle" page.
4. **Four short notes:** Sentora and Gami (a scan of the reserves their vaults touch, after verifying which they are); Script3/Blend (v2.1 pool scan); PaltaLabs/DeFindex (scan as a strategy input); Stenion maintainers (depth numbers for their deferred depth scoring).
5. **Stellar Community Fund:** one Build application (Open Track, up to $150K, paid 10/20/30/40%) in the round after #46 (dates not published yet), asking well under the cap; later a Public Goods award (up to $50K a quarter, invite-only) for the free public layer.
6. **A guest slot at the SDF developer meeting** with the YieldBlox replay as the demo; plain X posts with real captures.
7. Not used: Drips Stellar Wave (user rule).

### Business model (sequence)

Free and open (scanner, adapters, weekly page) funded by an SCF Build award → Public Goods award for the hosted free tier and DefiLlama upkeep → paid alerts and signed monthly reports for curators and pool admins, priced against Stellar's size (anchor: Hypernative is budgeted at about $25K a year by one SCF team; Stellar Expert plans $40-$340 a month), far below EVM risk retainers → optional pay-per-call data over x402 at or under Stellar Expert's prices, only if usage shows demand. Not now, and not in this repo: an active LP manager or any mainnet vault.

### Twelve-month success metrics

- DefiLlama: 3 Stellar volume adapters merged (Stellar DEX, Stellar AMM, Sushi Stellar).
- Coverage: every Blend v1/v2/v2.1 pool from the factory deploy history, plus fork pools (BLNT V3, Precept once live); scan refreshed at least daily.
- Users: 3 named protocols or curators using the scan or alerts (target list: Script3/Blend, Sentora or Gami, DeFindex), each with a public mention or a merged doc link.
- Upstream: 1 merged PR on `blend-capital/docs-v2`; 1 merged `stellar-docs` PR.
- Funding: 1 SCF Build award (target $60K-$100K); 1 Public Goods award.
- Revenue: 1 paying curator or pool admin at $1K-$3K a month, or the written finding that none will pay.
- Engineering truth: every modelled AMM venue validated against the pool's own quote; the Hubble-rebuilt book matches `sdex-orderbook` at the YieldBlox ledger.
- Attention: 1 SDF developer-meeting slot; 1 SDF, Messari or DefiLlama post citing a number from the project.

## What the MVP is

One repository where a lender, curator or investor picks a Stellar asset or a Blend pool and sees, in five minutes:

1. **Depth behind the price on every venue the feed reads:** SDEX order book, classic AMM, Aquarius constant-product, stable and concentrated, Sushi concentrated; each AMM venue validated against the pool's own quote.
2. **What really trades there:** volume per venue, measured, with the same rules as the DefiLlama adapters.
3. **Risk per reserve, for every Blend pool:** oracle setup (read from the contract), cost to push and hold the price compared with what could be borrowed, the flag, and why.
4. **History:** the same scan at past ledgers from Hubble state, including the YieldBlox ledger with full depth, and how long each reserve spent cheaper to attack than to lend against.
5. **For liquidity providers:** what a concentrated range would have earned on real Aquarius and Sushi history, after costs (today's backtester).

MVP is done when all five run from this repo on recorded captures (replay, zero live requests) and live read-only, one command writes the asset and pool reports, one web console shows them with provenance on every figure, and the release notes say plainly what works and what does not.

Not in the MVP: alerts and paid tiers (Part 2), a hosted live API, our own order-book engine (Hubble and `sdex-orderbook` cover it), an active LP manager or any vault work, any mainnet write (never), any claim to be first.

## Part 1: MVP (11 milestones)

Tiers from `ENGINEERING.md` section 3. Tier A (the risk method and anything that produces a flag) needs a contract approved by the user before code.

| # | Milestone | Tier | Size | Done when | Status |
|---|---|---|---|---|---|
| M1 | Build style and scaffold | B | S | `ENGINEERING.md`, agents, hooks, gates, check script; backups of the four sources (`work/LLR-001/`) | done (2026-11-28, in the working folder; carried here) |
| M2 | Move in | B | M | `packages/cl-backtest` (cl-lp-manager, `git mv`), `packages/lending-risk`, `packages/dex-volume`; one root lockfile with the same pins; `contracts/` unchanged; full check green: 27 + 50 + 29 TS tests, 18 contract tests, three web builds, demo data byte-identical | done (2026-12-08) |
| M3 | CI, one set of docs, the method document | B (METHOD v0 is a transcription, user approves) | M | CI runs `scripts/check.sh` on every push; Pages builds from the new paths; module docs links fixed; `docs/METHOD.md` v0 transcribes today's flag rule exactly as the code applies it; claims check script; PRIOR-ART updated (Damper, StellarIndex, SDF's service, Keel census) | planned |
| M4 | One data layer and the Hubble capture step | B | M | one read-only client (`packages/net`: allowlist, record/replay, rate limit) used by all three packages; one venue layer (`packages/venues`: Sushi factory and decoders, Aquarius readers, CAP-38 maths) with replays still byte-identical; `scripts/hubble/` writes query text + result + provenance (`llr.provenance.v1`) for each query; the first query recorded: USTRY/USDC offers at the YieldBlox ledger | planned (Hubble part needs the user's Google Cloud login) |
| M5 | Every venue the feed reads | A | L | Reflector's connector source read and recorded; Aquarius concentrated and Sushi V3 depth priced with the CL maths from on-chain tick state; Aquarius stable-swap with its invariant; each validated stroop-exact against the pool's own quote on a recorded ledger (DT-01); per-venue split in the report | planned |
| M6 | Every pool, every oracle build | A | M | pool discovery from Hubble events (every Blend factory `deploy`: v1, v2, v2.1, known forks); v1-era oracle builds read so `crossSourceMedian` stops being `null`; a full-fleet capture with provenance | planned |
| M7 | Risk rules, method v1 | A | M | two-sided flag with the break-even shown; cost to hold a price, not just touch it; dead-market and frozen-price checks; derived-price detection; Unknown ranks above pass; golden incident suite where YieldBlox flags before the first borrow (RK-01..15); METHOD v1 approved by the user | planned |
| M8 | History at any ledger | A | L | the scan at a past ledger from Hubble state (offers, pools, contract data); YieldBlox re-run with full depth and USTRY's real `c_factor`; a daily series per reserve since its pool was created; one cross-check against `sdex-orderbook` at the YieldBlox ledger | planned (needs M4 Hubble captures) |
| M9 | Volume, measured and upstream | B | M | the volume cross-check moved off Stellar Expert to Hubble trades and Horizon `/trade_aggregations`; fresh fixtures for SDEX, classic AMM, Sushi, Phoenix; DefiLlama drafts re-checked against upstream head; per-asset volume per venue joined into the risk report; PR texts ready for the user | planned |
| M10 | Asset and pool reports | B | M | one CLI: `asset <code:issuer>`, `pool <C…>`, `curator <list>` write schema-checked JSON and Markdown with depth and volume by venue, oracle setup, cost vs borrowable, flags with reasons, history summary, CL backtest summary; read-only disclaimer and estimate caveat on every report | planned |
| M11 | One console and release | C | L | `web/` replaces the three module apps: Lending risk, Liquidity, History, Volume, LP backtest, Method and limits; provenance chip on every figure; 375 px, light and dark, built with the taste skills; README, DEMO and PITCH rewritten for people; demo video with real captures; release notes; drafts for DefiLlama PRs, the Blend docs PR, four notes, SCF form, X posts | planned |

### Order and dependencies

```
M1 ─► M2 ─► M3
        └─► M4 ─┬─► M9 (DefiLlama window: as early as possible)
                ├─► M5 ─► M6 ─► M7 ─► M8
                └──────────────► M8
M5..M9 ─► M10 ─► M11
```

M3 and M4 can run side by side. M9 starts as soon as M4 lands because DefiLlama staff could add the same adapters themselves. M5 and M6 come before M8 because they are where Damper and Keel are closest.

## Part 2: After the MVP

Dates are targets, not commitments. All outreach is drafted for the user and sent by the user (G-OUTREACH).

| Phase | Target | Contents | Done when |
|---|---|---|---|
| P1 Visible | Dec 2026-Feb 2027 (starts at M9, before the rest of the MVP) | The user opens the DefiLlama PRs; free weekly scan page of every Blend pool; Blend `docs-v2` depth-check PR; SDF developer-meeting slot requested | at least 2 adapters merged; the weekly page running 4 weeks in a row |
| P2 Funding | round after SCF #46 (dates not published) | One SCF Build application, Open Track, asking well under the cap, tranches tied to discovery + scans, DefiLlama listings, alerts, a named user | application submitted; award or written decline |
| P3 First users | Q1-Q2 2027 | Alerts (webhook, email) when a reserve's cost to move drops below what can be borrowed; free pilot with one curator (Sentora or Gami, after checking which pools their vaults use) or Script3, in exchange for a public reference; scan of each new v2.1 or fork pool before launch | 1 named user on alerts; 1 written reference |
| P4 Public layer | Q2 2027 | Public Goods award request for the free tier and DefiLlama upkeep; nightly Hubble-vs-RPC spot check of depth with a trend file | Public Goods application sent; spot check green for 30 days |
| P5 Harden | Q2-Q3 2027 | Independent review of the flag rule and thresholds before anyone acts on flags commercially; method paper; `cargo deny`, `pnpm audit`, supply-chain review; vault property fuzzing (CLP-012) only if the vault is kept | review published; findings fixed or tracked |
| P6 Sustainability decision | Q3-Q4 2027 | Paid alerts and signed monthly reports for curators and pool admins; optional pay-per-call data over x402; Meridian 2027 talk once dates are posted | 1-2 paying users and a written go/no-go |

### Checkpoints (decide, do not drift)

- **Damper ships AMM-aware depth and full pool history:** our difference narrows to every-venue depth at any ledger, measured volume and the CL maths. Publish a side-by-side on the same pools and ledger; if Damper's numbers match ours, offer depth data to Damper instead of competing on the scan. Re-plan within 2 weeks.
- **Keel joins its depth to Blend oracle configs:** same response as Damper.
- **Hubble drops or delays the tables we read, or a query costs more than the user accepts:** fall back to `sdex-orderbook` for SDEX history and say which numbers lost coverage.
- **DefiLlama staff add the Stellar DEX, AMM or Sushi adapters first:** close those drafts, keep our measurement as an independent cross-check, and say so publicly.
- **Blend v3 or the Blend UI adds per-reserve oracle and depth warnings:** become a data source for it rather than a separate scanner.
- **June 2027 with no curator, pool creator or SDF team using the scan:** narrow to the two parts with no rival in our searches: depth across every venue at any ledger (Hubble state + CL maths), and the DefiLlama volume adapters.
- **A flag turns out wrong on a live pool:** stop publishing flags until the rule is fixed and re-reviewed, and say what happened.

## Open decisions for the user

1. Product name, and whether to rename this repository (GitHub keeps redirects). Not `sdex-orderbook`.
2. Hubble access: a Google Cloud project with billing (or the free sandbox) under the user's own login, for M4, M8 and M9.
3. `sdex-orderbook`: confirm maintenance mode and the README note (draft in `drafts/sdex-orderbook-readme-note.md`).

Decided on 2026-12-08: home is this repository with its history; the vault stays here, retired; lending-risk-lab and defillama-adapters had no git history to import.
