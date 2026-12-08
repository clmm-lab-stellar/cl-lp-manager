# Platform competitors: who sells or gives away a whole lending-risk and liquidity-analytics platform that overlaps liquidity-lending-risk (as of 2026-11-27)

Scope: whole offerings (risk managers, vault curators, security monitors, market-data vendors, Stellar data services and Stellar risk tools) that a Blend pool operator, a Stellar curator, an oracle provider or SDF could pick **instead of** this merged project. The merged project (working folder `liquidity-lending-risk/`, name not decided, Apache-2.0, read-only on mainnet) has four parts:

- (P1) **lending-risk-lab** (base): read-only Blend v1/v2/v2.1 scanner. Per reserve it reads the oracle setup (Blend aggregator, Reflector), measures depth behind the feed (SDEX book, classic AMM, Aquarius constant-product), compares the cost of a +50% push with the value borrowable, and flags manipulable reserves. Backtests the YieldBlox setup. 2026-11-08 capture: 8 pools, 29 reserves, 0 flagged.
- (P2) **defillama-adapters**: DEX volume for SDEX, classic AMM, Sushi Stellar V3 and Phoenix as DefiLlama dimension adapters (drafts, not posted).
- (P3) **cl-lp-manager**: CL LP backtester over Sushi Stellar V3 and Aquarius CL history, plus a testnet-only, unaudited vault. Its own verdict: keep the backtester, not a manager business.
- (P4) **sdex-orderbook** (`sdx`, Rust): SDEX order book, trade aggregations and paths from ledger data, no Horizon. `/order_book` and `/trade_aggregations` match Horizon; `/paths` does not yet.

Method and provenance. This pass (2026-11-27) ran about 45 web searches and page reads, read-only `gh api` GETs of public repos, read-only GETs to the DefiLlama public API, the GeckoTerminal public API and the Stellar Expert public API, and one npm and one crates.io registry read. Nothing was posted, signed up for, paid or contacted. It builds on the four projects' `PRIOR-ART.md` files (searched 2026-11-03) and on local notes in `/home/ezedikeevan/Desktop/blockchain/stellar/zero-to-one-discovery/notes/`. Those are cited as "[local: file]"; their URLs were read by earlier agents and were not re-read today. A line marked "read 2026-11-27" means I opened the page, repo or API today. A line marked "(search summary)" means I saw it only in a WebSearch result summary and did not open the source; treat it as weaker. Labels: **[Fact]** checkable fact from a page, repo or API; **[Company claim]** what a company says about itself; **[Promotional/first-party]** marketing or self-published material; **[Forecast]** a stated plan; **[Opinion]** a stated view; **[Inference]** my own reasoning.

## 0. Takeaway summary

1. **A direct open-source twin of P1 appeared on 2026-11-17.** Damper (`Dampper/damper-backend`, Apache-2.0) scans every Blend V2/V2.1 pool it can find and asks, per reserve, what it would cost to fake the oracle price and how much could leave the pool. It also ships a testnet guarded SEP-40 oracle and a live dashboard. It reads only the SDEX order book; it ignores classic AMM and Soroban AMM pools. It is the highest threat to P1 and it contradicts P1's 2026-11-03 prior-art verdict. [Fact] — [gh: Dampper/damper-backend README](https://github.com/Dampper/damper-backend) (read 2026-11-27)
2. **Keel moved toward the pool join.** On 2026-11-04 Keel published a Blend v2 pool census from the pool factory (12 pools, none in active status, two with material size). P1's prior art said Keel "does not enumerate Blend pools". [Fact] — [gh: Keel census](https://github.com/Keel-Official/keel-backend/tree/main/docs/evidences/2026-11-04-blend-v2-pool-census) (read 2026-11-27)
3. **StellarIndex is a free, Horizon-free Stellar data platform that P4's prior art missed.** It ingests Galexie ledgers, decodes SDEX, Soroswap, Aquarius, Phoenix, Comet and Blend, serves VWAP, TWAP and OHLC, runs cross-source oracle divergence checks, and says "Free. No paid plans." Its README lists no order-book or path endpoints. [Fact] — [gh: Stellar-Index/StellarIndex](https://github.com/Stellar-Index/StellarIndex); [stellarindex.io/pricing](https://stellarindex.io/pricing) (read 2026-11-27)
4. **None of the big DeFi risk firms works on Stellar, and the big ones are leaving DAO risk work.** Gauntlet left Aave in February 2024 and now sells vault curation (US$125M Series C from SBI, mid-2026). Chaos Labs left Aave on 2026-04-06, saying it ran the work at a loss; its Risk Oracles stopped updating. No Stellar work was found for Gauntlet, Chaos Labs, LlamaRisk, Block Analitica, Steakhouse or Re7. — sources in Q2.
5. **Risk curation already exists on Stellar, done in-house.** DefiLlama lists Gami Labs (category "Risk Curators") with about US$34.6M on Stellar, its largest chain, and Upshift with about US$97.2M on Stellar. They are more likely buyers than competitors. [Fact] — [api.llama.fi/protocol/gami-labs](https://api.llama.fi/protocol/gami-labs); [api.llama.fi/protocol/upshift](https://api.llama.fi/protocol/upshift) (read 2026-11-27)
6. **Stellar Expert's whole public API is now paid per request.** Every endpoint I probed returned HTTP 402 with an x402 offer of 1,000,000 units of the USDC contract (0.1 USDC at 7 decimals) per call. P2 had used its `ledger-stats` as an independent cross-check. [Fact] — Stellar Expert API probe (read 2026-11-27)
7. **Security monitors on Stellar are closed and per-client.** SDF's own monitoring guide names Hypernative, ChainPatrol and Blockaid. Hypernative's SDF tutorial shows a Blend utilization monitor, not oracle depth. — [stellar.org "flying blind"](https://stellar.org/blog/developers/flying-blind-why-onchain-monitoring-is-your-instrument-panel); [stellar.org Hypernative tutorial](https://stellar.org/blog/developers/monitoring-stellar-with-hypernative) (read 2026-11-27)
8. **DefiLlama still has no volume adapter for SDEX, the classic Stellar AMM, Sushi Stellar or Phoenix.** Its Stellar DEX volume overview lists Aquarius, Soroswap, Scopuly, Curve Stellar, LumenSwap and Allbridge Classic only. P2's slot is still open. [Fact] — [api.llama.fi/overview/dexs/stellar](https://api.llama.fi/overview/dexs/stellar) (read 2026-11-27)
9. **Reflector now reads Aquarius and Sushi pools.** Its Stellar connector added "Aqua and SushiSwap pools support" on 2026-10-09. Depth "behind the feed" therefore includes Soroban pools. P1 covers Aquarius constant-product but not Sushi CL; Damper covers neither. [Fact] — [gh: reflector-network/reflector-stellar-connector commits](https://github.com/reflector-network/reflector-stellar-connector/commits) (read 2026-11-27)

[Inference] Overall: no platform, paid or free, covers all four parts. The real fight is on Stellar, with small open-source teams (Damper, Keel, Stenion, StellarIndex) and with free data (StellarIndex, Dune, Hubble). The large risk firms are not here and are cutting DAO work, not adding chains.

## Q1. Stellar: what a Blend pool operator, curator or SDF could use instead (as of 2026-11-27)

### Takeaway
On Stellar the competition is small, open-source and fast. Damper does P1's core scan (SDEX only) and adds an on-chain oracle. Keel measures depth per asset and has started counting Blend pools. Stenion scores oracle setup but has not shipped depth and has been quiet since 2026-10-07. StellarIndex gives away a Horizon-free data API that overlaps P2 and P4. The paid options (Hypernative, Blockaid) are generic monitors. Script3/Blend publish guidance but no risk scanner. Stellar Expert moved to pay-per-call.

### Cited Findings

**Damper (new since 2026-11-03; closest overlap with P1)**
- [Fact] Org `Dampper` has four repos, all created 2026-11-17: `damper-contracts`, `damper-backend`, `damper-frontend`, `.github`. All are Apache-2.0 and have 0 stars. The backend was last pushed 2026-11-27. Its 16 commits come mostly from one account (12). — [gh: users/Dampper/repos](https://github.com/Dampper) (read 2026-11-27)
- [Fact] The pool scanner "Reads every Blend V2 / V2.1 pool it can find on mainnet and asks, for each reserve: if the oracle could be made to report a false price for this asset, how much could leave the pool, and what would it cost to produce that price?" It resolves each asset's upstream feed through the Blend oracle aggregator (`asset_configs`, `oracles`), reads `max_dev`, and classifies the feed as Reflector DEX, Reflector CEX or an operator-run feed. — [gh: damper-backend README](https://github.com/Dampper/damper-backend) (read 2026-11-27)
- [Fact] Cost model: "the USDC needed to clear the book up to P" on the SDEX order book against USDC, read from Horizon. It scores both directions (inflate collateral, deflate debt) against the cost of a 10x move. Tiers are critical, high, medium, low and external. — same README
- [Fact] Its first mainnet scan (ledger 65,532,762, 2026-11-17): Fixed V2 on ice, US$137.5M supplied, worst tier "external" (priced from Reflector's CEX feed); YieldBlox V2 on ice, worst tier "medium"; Etherfuse admin-frozen, priced by an operator feed with an admin key. — same README
- [Fact] Its stated limits: "The order-book model ignores classic AMM liquidity pools and Soroban AMMs"; pool discovery "is incomplete for pools deployed more than about seven days before the first run"; historical discovery is "planned". — same README
- [Fact] The contracts repo is a guarded SEP-40 oracle: median over up to 7 feeds, quorum, a per-asset anchor clamp, and a "manipulation-cost gate" fed by the keeper. It has a YieldBlox replay against "a minimal lending pool, not Blend itself". Status: "runs on Stellar testnet and has not been audited." — [gh: damper-contracts README](https://github.com/Dampper/damper-contracts); [gh: Dampper/.github profile](https://github.com/Dampper/.github) (read 2026-11-27)
- [Company claim] The org profile links a live dashboard at `damper-frontend.vercel.app`. I did not open it. — [gh: Dampper/.github profile](https://github.com/Dampper/.github)
- Threat to us: **high** for P1. Same question, same pools, same licence, daily commits, plus an oracle product that gives the scan a reason to exist. Weak spots: SDEX-only depth, no history backtest of real pool configs, no volume, CL or order-book work.

**Keel (per-asset liquidity engine; moving toward pools)**
- [Fact] `Keel-Official/keel-backend` was pushed 2026-11-27 and has no licence on GitHub. Its README: "Liquidity risk engine for the Stellar ecosystem. It measures effective liquidity depth from the SDEX orderbook and AMM pool reserves." Engine version `1.0.8-draft`. "Every asset Keel monitors is measured against USDC alone." It is "permanently read only". — [gh: keel-backend README](https://github.com/Keel-Official/keel-backend) (read 2026-11-27)
- [Fact] Commit of 2026-11-04: "count Blend v2 pools from the factory, not from DefiLlama". The evidence file says the v2 factory deployed 12 pools; at ledger 65,299,691 none was in active status (4 on-ice, 3 frozen, 5 never left setup); only Fixed and YieldBlox hold material size. It includes per-reserve supplied and borrowed amounts and a "Sentence for Deliverable 1" and a "submission-day re-check". — [gh: Keel census README](https://github.com/Keel-Official/keel-backend/tree/main/docs/evidences/2026-11-04-blend-v2-pool-census) (read 2026-11-27)
- [Fact] `@keel-official/mcp` 0.1.0 on npm, MIT, "Model Context Protocol server for Keel, the liquidity risk engine for Stellar. Read-only." Last modified 2026-09-28. `keel-landing` was pushed 2026-11-22. — [npm registry](https://registry.npmjs.org/@keel-official/mcp); [gh: Keel-Official repos](https://github.com/Keel-Official) (read 2026-11-27)
- [Inference] "Deliverable 1" and "submission day" suggest a grant submission. I did not find which one.
- Threat to us: **medium-high**. It already has the depth half (SDEX plus classic AMM), a February replay, an MCP server, and now a pool census. Adding the join to oracle configs is a small step for them.

**Stenion (oracle-config scoring)**
- [Fact] `stenion-lab/stenion`, MIT, 16 stars, "Open-source, continuous risk intelligence for Stellar/Soroban DeFi protocols." Last push 2026-10-07. Its site `stenion.vercel.app` answered HTTP 200. — [gh: stenion-lab/stenion](https://github.com/stenion-lab/stenion) (read 2026-11-27)
- [Fact] P1's prior art read its methodology and roadmap: it grades freshness and whether a deviation bound exists, and lists "market-depth-aware oracle scoring" as deferred. No push since, so that still stands. — [local: `/home/ezedikeevan/Desktop/blockchain/stellar/stellar-institutional-kit/projects/lending-risk-lab/PRIOR-ART.md`, 2026-11-03]
- Threat: **medium**. It owns the "risk score" framing and has stars and contributors, but it has been quiet for seven weeks.

**Stellar Oracle Shield (Sun Zu Lab)**
- [Fact] `sunzu-lab/stellar-oracle-shield`, Apache-2.0, pushed 2026-11-20. README: "an oracle risk monitoring and circuit-breaker infrastructure layer"; "a **risk signal**, not a price oracle". Each `(base, quote)` pair gets a 0-100 score from operator reports, mapped to healthy, degraded or unsafe. Last commits (2026-10-16 to 2026-11-03) add an "exploit and simulation suite". — [gh: sunzu-lab/stellar-oracle-shield](https://github.com/sunzu-lab/stellar-oracle-shield) (read 2026-11-27)
- [Fact] SCF #43, US$120k awarded. — [local: scf_register_tooling_infra_D1.md]
- [Promotional/first-party] Its SCF submission promises "a free public dashboard showing ... SDEX liquidity conditions" with a completion date of 2026-06-05. — [SCF submission](https://communityfund.stellar.org/submissions/recQ4g4OKMNXnHQX4) (search summary)
- Threat: **medium-low**. Per pair, not per pool. Complementary to a pool scan, but it competes for the same "oracle safety" grant and attention.

**safe-oracle / soroban-oracle-safety**
- [Fact] crates.io `safe-oracle` 0.4.0, updated 2026-06-02, 79 downloads, "Drop-in oracle protection for Stellar Soroban — five mathematically-verified guardrails". Its repository field now points to `Sahveli01/soroban-oracle-safety`. The old URL `Sahveli01/safe-oracle` returns 404. — [crates.io API](https://crates.io/crates/safe-oracle); gh 404 (read 2026-11-27)
- Threat: **low**. A library a protocol integrates, not a scanner.

**OctoPos / Untangled RMS**
- [Fact] OctoPos RMS docs: it watches positions every 60 s across Blend, Aquarius, SoroSwap, Phoenix, FxDAO and Untangled Vaults. Triggers include oracle staleness, "possible price manipulation", feed divergence, "TWAP deviation, VWAP manipulation, and single-trade price impact". The same page calls it "an experimental service developed as part of a hackathon" that is "not actively maintained". It does not describe DEX depth or manipulation cost. — [OctoPos RMS docs](https://133040d3f8e3b180eb7cc00169e2a1b6-cf-credio-docs.pages.dev/docs/OctoPos%20RMS%20Portfolio%20Risk%20Monitoring%20Services/rms) (read 2026-11-27)
- [Promotional/first-party] A LinkedIn post says "OctoPos RMS is now live: pool health reports every 3 hours, oracle anomaly alerts in real time on a public Telegram channel". API access is reported as paid by x402 in Stellar USDC, 30-day subscriptions. — [LinkedIn](https://vn.linkedin.com/in/luuminhtan); [OctoPos docs intro](https://133040d3f8e3b180eb7cc00169e2a1b6-cf-credio-docs.pages.dev/docs/OctoPos/intro) (search summary)
- [Fact] OctoPos won SCF #41 (US$120k, RFP) for a DeFi position API. — [local: scf_register_tooling_infra_D1.md]
- Threat: **low** for the scan (unmaintained), **medium** as a channel: it already has Blend position data and a paying-agent model.

**StellarIndex (free Horizon-free data platform; overlaps P2 and P4)**
- [Fact] `Stellar-Index/StellarIndex`, Apache-2.0, created 2026-07-15, pushed 2026-11-27, about 9,468 commits from one author. "Horizon is not in our architecture. We don't ingest, proxy, or depend on Horizon." Ingestion: "Galexie → dispatcher → per-source decoders for SDEX, Soroswap, Aquarius, Phoenix, Comet, Blend, DeFindex, CCTP, Rozo, plus the Reflector / Redstone / Band oracles". It serves `/price`, `/vwap`, `/twap`, `/ohlc`, `/history`, `/markets`, `/pairs`, plus "Cross-source divergence detection — CoinGecko plus the on-chain Reflector, RedStone, Band and Chainlink oracles". Status "Pre-v1". The README lists no order-book or path endpoints. — [gh: StellarIndex README](https://github.com/Stellar-Index/StellarIndex) (read 2026-11-27)
- [Fact] Pricing page: "Free. No paid plans." Anonymous: US$0, 1,000 requests/min per IP. Free account: 6,000 requests/min. "Anonymous reads are a permanent commitment". Its home page also shows Blend backstop and emission streams priced by hourly VWAP. — [stellarindex.io/pricing](https://stellarindex.io/pricing); [stellarindex.io](https://stellarindex.io) (read 2026-11-27)
- Threat: **medium-high** for P2 (per-venue volume is a query away) and for P4's `/trade_aggregations` (OHLC from ledgers, free). **Low** for P4's order book and paths, which it does not list. **Low-medium** for P1: it has oracle divergence, not depth-versus-borrowable.

**Stellar Expert (explorer; now pay-per-call)**
- [Fact] Today `market/XLM/USDC`, `.../candles`, `contract/{id}/events`, `ledger/ledger-stats` and `asset/XLM/stats-history` all answered HTTP 402. The `payment-required` header decodes to x402 version 2, network `stellar:pubnet`, amount `1000000` of asset `CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75` (the mainnet USDC contract), fees sponsored. At 7 decimals that is 0.1 USDC per request. — Stellar Expert API probe (read 2026-11-27)
- [Fact] Local project notes record the contract-events endpoint going 402 on 2026-11-08 ~05:40 UTC. — [local: `/home/ezedikeevan/Desktop/blockchain/stellar/stellar-institutional-kit/projects/defillama-adapters/SOURCES.md`; `lending-risk-lab/RISKS.md`]
- Threat: **low** as a competitor (no risk product found), but a **cost and dependency** risk. It also shows Stellar data buyers are now being asked to pay per call.

**Script3 / Blend (the protocol's own tooling)**
- [Fact] Blend's pool-creator docs say: "Oracles CANNOT be changed after a pool is created". They recommend TWAPs for "high-volatility or low-liquidity assets" and multi-source aggregation, and list Reflector and RedStone as "well known oracles". RedStone was added on 2026-03-05. — [gh: blend-capital/docs-v2 selecting-an-oracle.md](https://github.com/blend-capital/docs-v2/blob/main/pool-creators/selecting-an-oracle.md) (read 2026-11-27)
- [Fact] Script3's most recent repos are `auctioneer-bot` (pushed 2026-11-23) and `yieldblox-incident-remediation` (2026-03-20). Blend's are `blend-ui`, `blend-sdk-js`, `blend-contracts-v2` (all 2026-10-26). I found no risk scanner, depth monitor or risk dashboard repo. `oracle-aggregator` was last pushed 2025-04-11. — [gh: orgs/script3](https://github.com/script3); [gh: orgs/blend-capital](https://github.com/blend-capital) (read 2026-11-27)
- [Opinion] BlockSec called the YieldBlox loss a pool-operator configuration issue rather than a core Blend flaw. — [BlockSec](https://blocksec.com/blog/yieldblox-dao-incident-on-stellar-oracle-misconfiguration-enabled-a-10m-drain) (search summary)
- [Fact] Local notes: Blend v3 "is in ideation"; the Comet BLND-USDC pool lost 717k USDC on 2025-08-25 to a swap bug. — [local: meetings_mining_C.md]
- Threat: **medium** (absorb risk). If Blend v3 or the official UI adds per-reserve oracle and depth warnings, third-party scanners lose their main buyer.

**Reflector (the oracle most pools read)**
- [Fact] `reflector-stellar-connector` commits: 2026-05-25 "rescale MIN_VOLUME ... skip DEX for periods without pool reserves"; 2026-10-09 "Aqua and SushiSwap pools support; per-source pool providers"; 2026-11-06 release 4.3.1. — [gh: reflector-network/reflector-stellar-connector](https://github.com/reflector-network/reflector-stellar-connector/commits) (read 2026-11-27)
- [Fact] I found no Reflector post-incident announcement of new manipulation guards. Third-party write-ups quote Reflector saying its infrastructure "was not exploited". — [QuillAudits/dev.to](https://dev.to/quillaudits/how-a-single-trade-caused-yieldblox-10m-loss-34hk) (search summary)
- [Inference] Reflector has no public risk dashboard I could find. Its own data on pool reserves and volume per period makes it a natural future competitor or partner for depth scoring.
- Threat: **low-medium**.

**Hubble, Dune and Allium (raw Stellar data)**
- [Fact] Dune documents `stellar.history_trades` and other `stellar.*` tables; no Stellar rows in the cross-chain `dex.trades` table were found. — [docs.dune.com Stellar](https://docs.dune.com/data-catalog/stellar/history_trades.md) (search summary)
- [Fact] Allium documents a Stellar DEX trades table with a protocol column (e.g. Soroswap). Allium powered SDF's institutional infrastructure report (March 2026). — [docs.allium.so Stellar dex trades](https://docs.allium.so/historical-data/supported-blockchains/other-ecosystems/stellar/dex/trades.md); [stellar.org report](https://stellar.org/resources/institutional-infrastructure-report) (search summary)
- [Fact] PaltaLabs' Dune dashboards (SCF #35, US$25k) lapsed "due lack of payment for Dune Credits". — [local: scf_register_tooling_infra_D1.md]
- [Fact] LendWise (SCF #45, US$66.7k after a cut from US$120k) plans "cross-chain lending intelligence adding Stellar/Blend" with Hubble BigQuery reconstruction. I found no public repo or site by web search. — [local: scf_register_apps_D3.md]; web search 2026-11-27 returned unrelated companies
- Threat: **low-medium**. Raw data lowers the cost for anyone to build a scan, but none of these ships one.

**Paid monitors active on Stellar (Hypernative, Blockaid, ChainPatrol)**
- [Fact] SDF's guide names "Hypernative, ChainPatrol, and Blockaid" as "monitoring providers active in the Stellar ecosystem" and suggests watching "abnormal price deviations, oversized flash loans, and unusual swaps". No open-source tool is named. — [stellar.org "flying blind"](https://stellar.org/blog/developers/flying-blind-why-onchain-monitoring-is-your-instrument-panel) (read 2026-11-27)
- [Fact] SDF's Hypernative tutorial builds a per-block agent that reads Blend `get_reserve()` and alerts on utilization. It does not cover oracle or price manipulation. Hypernative's Stellar docs need a login. — [stellar.org Hypernative tutorial](https://stellar.org/blog/developers/monitoring-stellar-with-hypernative) (read 2026-11-27)
- [Fact] Blockaid supplied forensics and wallet identification in the YieldBlox incident; validators quarantined about US$7.3M. — [Blockaid blog](https://blockaid.io/blog/73-quarantined-how-blockaid-and-stellar-validators-contained-a-10m-price-manipulation-attack) (search summary; also read by an earlier agent, [local: verify_round2_P083.md])
- See Q3 for funding and threat.

**Curators and vaults already on Stellar (buyers more than rivals)**
- [Fact] DefiLlama: Gami Labs, category "Risk Curators", listed 2026-05-29, chains Base, Flare, Hemi, Avalanche, Stellar, Ethereum, Robinhood Chain. Stellar TVL about US$34.6M, its largest chain. No GitHub, 0 audits listed. Its yield pools include "Gami earnUSDC" on Stellar at about US$31.6M. — [api.llama.fi/protocol/gami-labs](https://api.llama.fi/protocol/gami-labs); [yields.llama.fi/pools](https://yields.llama.fi/pools) (read 2026-11-27)
- [Fact] DefiLlama: Upshift ("Onchain Capital Allocator") has about US$97.2M on Stellar, second only to Ethereum among its chains. — [api.llama.fi/protocol/upshift](https://api.llama.fi/protocol/upshift) (read 2026-11-27)
- [Promotional/first-party] A Fordefi customer story says Gami runs an earnUSDC vault on Stellar on Upshift's infrastructure. — [Fordefi](https://fordefi.com/customer-stories/how-gami-labs-curates-institutional-vaults-with-fordefis-policy-engine) (search summary)
- [Fact] Blend Pools V2 TVL on DefiLlama is about US$96.9M today. — [api.llama.fi/protocols](https://api.llama.fi/protocols) (read 2026-11-27)
- [Inference] Gami and Upshift do their own risk work on about US$130M of Stellar deposits. They are the likeliest paying users of depth and oracle data on Stellar. Neither publishes Stellar risk tooling I could find.

**Alterscope (Solity Network)**
- [Company claim] "Live on Stellar and Ethereum." It shows "seven factors per lending pool, shown as levels", asset backing and "ease of sale". Supporters listed include IOSG, Delta Blockchain Fund, Consensys, PwC and Google Cloud. No pricing. — [alterscope-site.pages.dev](https://alterscope-site.pages.dev/) (read 2026-11-27)
- [Fact] SCF #24 (US$38.4k) and #26 (US$99.2k) for a Soroban "Know Your Protocol" risk dashboard. — [local: scf_register_tooling_infra_D1.md]
- Threat: **low-medium**. Closed scoring, not depth-versus-borrowable; I could not see which Stellar pools it covers.

**Others named in the brief**
- StellarChain: SCF-funded explorer (US$240.6k, plus public-goods rounds); no risk or depth product found. — [local: scf_register_tooling_infra_D1.md]. Threat **low**.
- Mercury / Zephyr (Xycloo): managed indexer, relaunched as a paid production indexer; no published 2026 price list found. — [local: meetings_mining_C.md]; [developers.stellar.org indexers](https://developers.stellar.org/docs/data/indexers) (search summary). Threat **low**.
- Ortege and OrbitLens: no 2026 Stellar risk or depth product found by search (Ortege appears only as a 2024 meeting mention). — [local: meetings_mining_C.md]; web search 2026-11-27. Not verified further.
- Soroswap / PaltaLabs: Dune dashboards (lapsed) and the archived DeFindex repo; no risk product. — [local: scf_register_tooling_infra_D1.md; cl-lp-manager/PRIOR-ART.md]. Threat **low**.
- DeRisk (Carmine Options, SCF #20, US$50k): "Lending-protocol bad-debt early warning vs DEX liquidity" dashboard; no repo evidence. — [local: scf_register_tooling_infra_D1.md]. It is old prior art for the idea; not checked live.
- SDF "Stellar DeFi Hub": described as "upcoming" to "track the progress of Stellar DeFi in real-time". — [stellar.org "what the DeFi"](https://stellar.org/blog/ecosystem/what-the-defi-is-happening-on-stellar) (read 2026-11-27). [Inference] If it shows per-pool risk, it would be the strongest absorber. Its scope is not public.

### Inferences
- [Inference] P1's lead is no longer "nobody does this". It is now "we measure all the venues Reflector actually reads (SDEX, classic AMM, Aquarius) and backtest real configs over history". Damper measures SDEX only and replays against a toy pool.
- [Inference] Three open teams (Damper, Keel, Stenion) are each one step from the full join. The window for being the default public scan is short.
- [Inference] The Stellar buyers with money (Gami, Upshift, Blend's Fixed pool) are few. Most pools are on ice or frozen (Keel's census, P1's capture). The product case rests on SDF, oracle providers and curators, not on pool operators.

## Q2. DeFi risk managers and curators on other chains

### Takeaway
The big risk firms have moved from paid DAO risk work to vault curation, where they earn fees on deposits. Gauntlet left Aave in 2024. Chaos Labs left Aave in April 2026, calling the work loss-making. LlamaRisk is Aave's remaining provider. None of them shows any Stellar work. The curator market is concentrated: a handful of firms hold most curated deposits. These firms are a threat only if Stellar deposits grow large enough to attract them.

### Cited Findings

**Who left which DAO, and why**
- [Fact] Gauntlet left Aave in February 2024 after about four years as risk steward. Co-founder John Morrow cited "inconsistent guidelines and unwritten objectives" from Aave's largest stakeholders. Coverage also mentions disputes over its ARB-incentive work and its work for competitors. — [Aave governance "Gauntlet is leaving Aave"](https://governance.aave.com/t/gauntlet-is-leaving-aave/16700); [Blockworks](https://blockworks.co/news/gauntlet-discontinues-work-at-aave) (search summary)
- [Fact] Chaos Labs announced its exit from Aave on 2026-04-06. Its forum post gives four reasons: core contributors (BGD Labs, ACI) left, raising workload; V4 "expands the scope of the risk function"; it ran the engagement at a loss for three years; and "a fundamental misalignment on how risk should be managed at Aave". It said a budget increase "alone" would not fix that. — [Aave governance "Chaos Labs Is Leaving Aave"](https://governance.aave.com/t/chaos-labs-is-leaving-aave/24386) (read 2026-11-27)
- [Fact] The Block reports a 2025 budget of US$3M, an estimated minimum of US$8M to run V3 and V4, and an Aave Labs offer of US$5M. — [The Block, 2026-04-06](https://www.theblock.co/post/396458/top-aave-risk-manager-chaos-labs-exits-amid-governance-dispute) (read 2026-11-27)
- [Opinion] Aave Labs' reply says the Chaos proposal sought "formalizing an expanded price oracle partnership across all new deployments", which the DAO did not support; Chainlink remains the main oracle. Aave Labs said it would "work closely with Llama Risk". — [Aave governance thread](https://governance.aave.com/t/chaos-labs-is-leaving-aave/24386) (read 2026-11-27)
- [Fact] LlamaRisk posted a continuity plan and an epoch-4 renewal ARFC. It reported that Chaos Labs "has discontinued its Risk Oracles, with no updates published since April 8th" and that it would handle those functions manually. — [LlamaRisk continuity post](https://governance.aave.com/t/llamarisk-ensuring-continuity-of-aaves-risk-management/24397); [ARFC renew LlamaRisk epoch 4](https://governance.aave.com/t/arfc-renew-llamarisk-as-risk-service-provider-epoch-4/24446) (search summary)
- [Fact] In June 2026 Aave proposed a new risk framework (asset, bridge and chain risk plus automated monitoring) after a US$290M KelpDAO exploit. — [The Block, 2026-06-09](https://theblock.co/news/defi/2026-06-09-new-aave-risk-framework-proposed-following-kelpdao-exploit-404136) (search summary)
- [Inference] The lesson for us: protocol-paid risk retainers are hard to make profitable even at Aave's size. A Stellar risk service sold to pool operators would face the same economics at a far smaller scale.

**Gauntlet**
- [Fact] US$125M Series C, sole investor SBI Holdings; the round closed in June 2026 and was reported on 2026-07-09. Valuation not disclosed. Gauntlet "shifted" to vault curation around 2023-24. Named clients: Apollo, Coinbase, Circle. 40 employees. Tarun Chitra: "DAOs were kind of inefficient for managing a lot of DeFi assets." — [Fortune, 2026-07-09](https://fortune.com/2026/07/09/gauntlet-defi-vault-risk-curation-tarun-chitra-sbi-holdings-fundraise/) (read 2026-11-27)
- [Fact] DefiLlama "Risk Curators": Gauntlet about US$1.56B, on Base, BNB, Ethereum, Arbitrum and others. — [api.llama.fi/protocols](https://api.llama.fi/protocols) (read 2026-11-27)
- [Fact] No Gauntlet work on Stellar, Soroban or Blend was found. — web search 2026-11-27 (search summary); same result in P1's prior art 2026-11-03
- Business model: curator fees on vault deposits (rates not public in what I read). Not open source.
- Threat: **low** today. **Medium** if Stellar lending deposits grow and a Stellar vault venue (Upshift, DeFindex) invites outside curators.

**Chaos Labs (incl. Edge Risk Oracles)**
- [Fact] US$55M Series A led by Haun Ventures (August 2024); earlier seed of about US$20M led by PayPal Ventures and Galaxy. — [PR Newswire](https://prnewswire.com/news-releases/chaos-labs-announces-55m-series-a-funding-round-led-by-haun-ventures-to-scale-onchain-economic-security-302223616.html) (search summary)
- [Fact] Edge Risk Oracles pushed automated cap and parameter updates on Aave (supply/borrow caps, Slope2, CAPO). Its February 2026 report shows 34 cap-oracle updates. — [Chaos Labs Edge on Aave](https://chaoslabs.xyz/posts/edge-risk-oracles-dynamic-caps-now-live-on-aave); [Aave forum Feb 2026 update](https://governance.aave.com/t/chaos-labs-monthly-community-update/11174/38) (search summary)
- [Company claim] Its site lists customers including Aave (now former), Jupiter and GMX. No Stellar customer listed. — [chaoslabs.xyz](https://chaoslabs.xyz/) (search summary)
- [Fact] No Chaos Labs Stellar work found. — web search 2026-11-27 (search summary)
- Open source: not confirmed for Edge. Pricing: retainer, not public.
- Threat: **low-medium**. It has just lost its biggest client and owns an "oracle plus risk" product. Stellar now has Chainlink, Pyth and RedStone feeds ([local: sdf_bullish_signals_2026-11-05.md; meetings_mining_C.md]), so a risk-oracle vendor could enter. No sign yet.

**LlamaRisk**
- [Fact] Aave's remaining risk service provider after April 2026 (see above). A third-party profile calls it a firm providing "research, advisory services, and automated risk infrastructure". — [Caplight](https://www.caplight.com/company/llamarisk) (search summary)
- No Stellar work found. Not checked: its public portal and other clients.
- Threat: **low**.

**Block Analitica and B.Protocol / Risk DAO**
- [Fact] Block Analitica is Sky's (formerly MakerDAO) risk provider, curates Morpho vaults (Flagship ETH/USDC/USDT, Moonwell on Base), and runs "Sphere" stablecoin risk analysis. — [Morpho forum profile](https://forum.morpho.org/u/BlockAnalitica); [RootData](https://www.rootdata.com/projects/detail/block%20analitica?k=ODc4OA%3D%3D) (search summary)
- [Fact] Risk DAO (B.Protocol and 1kx, 2022) published open-source risk dashboards, a Bad Debt Dashboard "as a public good", a Risk Level Index, and SmartLTV, which sets LTV on-chain from "the asset's DEX liquidity and the asset's volatility". SmartLTV is "open source like all other development made by B.Protocol". — [Risk DAO intro](https://medium.com/risk-dao/introducing-risk-dao-75a241115c95); [SmartLTV on Morpho](https://medium.com/b-protocol/smartltv-is-live-on-mainnet-automating-risk-management-on-morpho-vaults-bcd290d1ee08) (search summary)
- [Inference] SmartLTV is the clearest prior art for "liquidity-aware collateral limits". P1 must not present "depth versus borrowable" as a new idea. Its contribution is doing it for Stellar venues and Blend configs.
- 2026 activity of Risk DAO dashboards: not confirmed.
- Threat: **low** (no Stellar), but **high** as prior art for any novelty claim.

**Steakhouse, Sentora, Re7 and the curator market**
- [Fact] DefiLlama "Risk Curators" today: Sentora about US$2.71B, Steakhouse Financial about US$2.46B, Gauntlet about US$1.56B, Nonce Capital about US$0.47B. None lists Stellar. — [api.llama.fi/protocols](https://api.llama.fi/protocols) (read 2026-11-27)
- [Fact] One August 2026 report puts curated DeFi vaults at about US$11.3B, with the top five curators holding 69%. — [Cryptopolitan](https://www.cryptopolitan.com/morpho-leads-curated-defi-market/) (search summary)
- [Promotional/first-party] Steakhouse says it was the first Morpho curator past US$2B and distributes through Coinbase and Robinhood. — [Steakhouse Kitchen](https://kitchen.steakhouse.financial/p/defi-markets-update-2026-07-14); [Morpho story](https://morpho.org/stories/steakhouse) (search summary)
- [Fact] Re7 Labs curates on Morpho, Euler, Silo, Mellow and Kamino across about 14 chains; no Stellar listed. — [Portals blog](https://www.blog.portals.fi/re7-capital-how-institutional-defi-vault-curation-works); [DappRadar](https://dappradar.com/dapp/re7-labs) (search summary)
- Threat: **low**. They are possible future customers of Stellar depth data if they enter, not makers of it.

**Rating providers: Exponential and Credora**
- [Fact] Exponential (US$14M seed led by Paradigm, 2022) graded pools A-F. By October 2026 exponential.fi redirected to YO Protocol's "Risk Graph", and grades moved behind YO's API. — [Solana Compass](https://solanacompass.com/projects/exponential); [Fortune 2022](https://dc.fortune.com/2022/10/03/uber-amazon-vets-raise-14-million-paradigm-defi-platform/) (search summary)
- [Fact] RedStone acquired Credora in September 2025; ratings are to be distributed through RedStone oracle integrations as "Credora by RedStone". — [RedStone blog](https://blog.redstone.finance/2025/09/04/redstone-acquires-credora-strategic-expansion-into-risk-ratings/) (search summary)
- [Inference] RedStone is one of the two "well known oracles" in Blend's docs. Credora-style ratings could reach Blend pools through RedStone with no new vendor. That is a credible, if unconfirmed, route for an incumbent into Stellar lending risk.
- Threat: Exponential **low** (retired); Credora/RedStone **low-medium**.

## Q3. Security monitoring with oracle or manipulation alerts

### Takeaway
These firms sell real-time alerts and transaction screening, mostly per client and closed. Hypernative and Blockaid are already on Stellar. None publishes a per-reserve "cost to move the feed" figure. They compete with us for the security budget of a pool operator, not on the analysis itself.

### Cited Findings
- **Hypernative.** [Fact] US$40M Series B announced 2025-06-10, co-led by Ten Eleven and Ballistic Ventures. — [The Block](https://www.theblock.co/news/deals/2025-06-10-crypto-security-startup-hypernative-series-b-357627) (search summary). [Fact] Pricing not public ("contact sales"). — [G2](https://www.g2.com/products/hypernative/pricing) (search summary). [Fact] SCF #26, US$50k; a Stellar project budgeted "~$25K per year" for "Hypernative or similar monitoring". — [local: scf_register_tooling_infra_D1.md; scf_register_financial_D2.md]. [Fact] SDF tutorial shows a Blend utilization agent (above). Open source: no. Threat: **medium**. It is SDF-endorsed and can read Blend state every block; it does not measure depth.
- **Blockaid.** [Company claim] "real-time detection of abnormal price shifts, manipulation patterns, and suspicious fund movements"; its Scallop lending case lists "cross-oracle comparison against an independent price feed". It is integrated in the LOBSTR and Freighter wallets. — [Blockaid onchain monitoring](https://blockaid.io/onchain-monitoring); [Scallop case](https://www.blockaid.io/blog/how-scallop-secures-its-lending-protocol-with-blockaids-onchain-monitoring) (search summary). Open source: no. Pricing: not public. Threat: **medium-low**.
- **Hexagate (Chainalysis).** [Fact] Chainalysis acquired Hexagate in December 2024. [Company claim] Monitors "across 75+ chains from a single console", "from smart contracts to oracles", and is offered "to selected chains at no cost". No Stellar evidence found. — [Chainalysis Hexagate for Chains](https://www.chainalysis.com/product/hexagate-for-chains/) (search summary). Threat: **low** (would rise if SDF took the free "for chains" offer).
- **Forta.** [Fact] Forta Firewall launched in November 2024 as transaction screening with an AI model (FORTRESS). No Stellar evidence found. — [The Block](https://www.theblock.co/post/327244/a16z-forta-firewall-smart-contract-exploits) (search summary). Threat: **low**.
- **CertiK Skynet.** [Fact] Monitoring and security scores; CertiK had an SCF #25 award. No Stellar oracle or depth product found. — [CertiK Skynet report](https://certik.com/skynet-report) (search summary); [local: scf_register_tooling_infra_D1.md]. Threat: **low**.
- **Cyvers.** [Fact] SCF #26 award (CyVers). No current Stellar monitoring evidence found in this pass. — [local: scf_register_tooling_infra_D1.md]; web search 2026-11-27 (search summary). Threat: **low**.
- **OpenZeppelin Monitor (open source).** [Fact] Supports Stellar; rules fire on matched transactions or events; no state-read primitive as of its v1.7.0 (2026-10-22). — [local: verify_round2_P083.md]. Not re-checked today. Threat: **low** for depth analysis; it is a possible alert channel for our flags.

## Q4. Market-data and liquidity-analytics vendors

### Takeaway
The big market-data vendors measure CEX order-book depth and EVM DEX pools. I found none that publishes SDEX order-book depth, Stellar classic AMM depth or Soroban AMM depth. Kaiko is on Stellar as a price oracle, not a depth feed. For Stellar DEX volume, the free sources are DefiLlama (partial), StellarIndex, Dune, Allium and Hubble.

### Cited Findings
- **Kaiko.** [Fact] Kaiko's "Data On-Ramp" is live on Stellar mainnet and Soroban as a signed price oracle for 16 assets including XLM, updated every 60 minutes. The article does not mention SDEX data or depth. — [Kaiko news](https://www.kaiko.com/news/kaiko-deploys-its-data-on-ramp-on-the-stellar-network) (read 2026-11-27). [Fact] Kaiko defines depth as bids and asks within x% of mid; its full market-structure tier starts at US$4,333/month. — [docs.kaiko.com](https://docs.kaiko.com/explore-our-data/data-dictionary); [Kaiko analytics suite](https://www.kaiko.com/pages/analytics-suite) (search summary). Threat: **low** (would be **medium** if it added SDEX books, since it already has a Stellar footprint).
- **Amberdata, Coin Metrics.** [Fact] Their DEX coverage lists EVM venues (Uniswap, Sushi, Curve, Balancer and others). No Stellar DEX coverage found. — [Amberdata docs](https://docs.amberdata.io/llms-full.txt); [Coin Metrics DEX data](https://docs.coinmetrics.io/network-data/defi-data-overview/decentralized-exchange-data) (search summary). Threat: **low**.
- **Allium.** Stellar DEX trades table documented; powers SDF reports (Q1). Paid enterprise data. Threat: **low-medium** (data, not risk).
- **Dune.** `stellar.*` tables, free tier with paid credits (Q1). Threat: **low**.
- **Artemis.** No Stellar metrics announcement found. — web search 2026-11-27 (search summary). Threat: **low**.
- **Token Terminal.** [Fact] SCF #38, US$150k for standardized Stellar metrics. — [local: scf_register_tooling_infra_D1.md]. A Stellar project page exists. — [tokenterminal.com Stellar](https://tokenterminal.com/explorer/projects/stellar/learn) (search result link only). Threat: **low** (protocol revenue, not depth).
- **GeckoTerminal / CoinGecko.** [Fact] The public API lists a `stellar` network. The DEX list call was rate-limited (HTTP 429), so I could not confirm which Stellar venues it tracks. — [api.geckoterminal.com networks](https://api.geckoterminal.com/api/v2/networks) (read 2026-11-27). Threat: **low** (prices and pool volume, no risk).
- **DefiLlama itself.** [Fact] Stellar DEX volume overview: total 24h about US$647k, from Aquarius Stellar, Soroswap AMM, Scopuly, Curve Stellar, LumenSwap and Allbridge Classic. TVL listings exist for "Stellar DEX" (about US$11.9M), "Stellar AMM" (about US$6.0M), "Sushi Stellar" (about US$16.2M) and "Phoenix DeFi Hub", but they have no volume rows. — [api.llama.fi/overview/dexs/stellar](https://api.llama.fi/overview/dexs/stellar); [api.llama.fi/protocols](https://api.llama.fi/protocols) (read 2026-11-27). [Fact] DefiLlama yield pages have a "risk" tab (e.g. for Gauntlet vaults); the Blend pool's risk page returned HTTP 403 to my fetch, so I could not see what it shows for Stellar. — [defillama.com yields risk](https://defillama.com/yields/pool/e8a6579f-75bd-4b55-9084-de31affed8e2/risk) (fetch failed 2026-11-27). Threat: **low**. It is P2's distribution channel. If someone else posts the four adapters first, P2 loses its point.

## Q5. Comparison table

Legend: Y = yes; P = partial; N = no; ? = not verified. "Stellar" = covers Stellar mainnet today.

| Competitor | Lending risk scan (per pool/reserve) | Oracle depth (cost to move feed) | DEX volume | CL backtest | Horizon-free order book | Stellar coverage | Open source | Price |
|---|---|---|---|---|---|---|---|---|
| **This project (merged)** | Y (Blend v1/v2/v2.1) | Y (SDEX + classic AMM + Aquarius CP) | Y (4 venues, as adapters) | Y (Sushi V3, Aquarius CL) | Y (book, aggregations; paths not yet) | Y | Y (Apache-2.0) | Free |
| Damper | Y (Blend V2/V2.1) | P (SDEX book only) | N (24h volume read for scoring only) | N | N (reads Horizon) | Y | Y (Apache-2.0) | Free |
| Keel | P (pool census 2026-11-04; engine per asset) | Y (SDEX + classic AMM, per asset vs USDC) | P (trade metrics per pair) | N | N (reads Horizon) | Y | ? (backend no licence; MCP MIT) | ? |
| Stenion | P (per market score; no depth) | N (deferred) | N | N | N | Y | Y (MIT) | Free |
| Stellar Oracle Shield | N (per pair) | P (readiness score incl. SDEX liquidity) | N | N | N | Y (testnet then mainnet per README) | Y (Apache-2.0) | Free (dashboard promised) |
| OctoPos RMS | P (position health; oracle triggers) | N | N | N | N | Y (unmaintained) | ? | x402 subscription (search summary) |
| StellarIndex | N | N (oracle divergence only) | Y (per venue trades, VWAP/OHLC) | N | P (Galexie, Horizon-free; no book/paths listed) | Y | Y (Apache-2.0) | Free, no paid plans |
| Stellar Expert | N | N | P (market stats) | N | N | Y | P (explorer repo open; API paid) | 0.1 USDC per call (x402) |
| Hubble / Dune / Allium | N | N | P (raw trades) | N | Y (data, not an API) | Y | N | Free tier / paid |
| Script3 / Blend | N (docs only) | N | N | N | N | Y | Y | Free |
| Reflector | N | ? (reads pool reserves, no public risk view) | ? | N | N | Y | Y | Oracle fees ? |
| Hypernative | P (custom agents; Blend utilization example) | N | N | N | N | Y | N | Not public (~US$25k/yr budgeted by one SCF team) |
| Blockaid | N (monitoring) | N | N | N | N | Y | N | Not public |
| Hexagate / Forta / CertiK / Cyvers | N | N | N | N | N | N/? | N | Not public |
| Gauntlet | Y (EVM, Solana) | Y (in models, not public) | N | N | N | N | N | Curator fees / retainer |
| Chaos Labs (Edge) | Y (EVM, Solana) | Y (in models) | N | N | N | N | ? | Retainer (lost Aave) |
| LlamaRisk | Y (Aave) | ? | N | N | N | N | ? | Retainer |
| Block Analitica | Y (Sky, Morpho) | ? | N | N | N | N | ? | Retainer / curator fees |
| B.Protocol / Risk DAO | Y (dashboards, SmartLTV) | Y (DEX liquidity in LTV) | N | N | N | N | Y | Free |
| Steakhouse / Sentora / Re7 | P (own vault risk) | ? | N | N | N | N | N | Curator fees |
| Gami Labs / Upshift | P (own vault risk) | ? | N | N | N | Y (~US$34.6M / ~US$97.2M) | N | Curator / vault fees |
| Alterscope | P (7 pool factors, levels) | ? | N | N | N | Y (claims) | N | Not public |
| Exponential (YO) | P (A-F grades; retired) | N | N | N | N | N | N | YO API |
| Credora by RedStone | P (ratings) | N | N | N | N | ? (via RedStone) | N | Not public |
| Kaiko | N | P (CEX depth; no SDEX found) | P (CEX/EVM DEX) | N | N | P (price oracle only) | N | From US$4,333/month |
| Amberdata / Coin Metrics | N | P (CEX/EVM) | P (EVM DEX) | N | N | N | N | Paid |
| DefiLlama | N (yield "risk" tab not verified for Stellar) | N | P (no SDEX/AMM/Sushi/Phoenix volume) | N | N | P | Y (adapters) | Free / Pro |
| GeckoTerminal | N | N | ? | N | N | P (network listed) | N | Free / paid API |
| Token Terminal / Artemis | N | N | P | N | N | P / N | N | Paid |

Sources: rows follow the cited findings in Q1 to Q4. For CL backtests, the only Stellar rival in P3's prior art was Peridot, which had planned but not built one as of 2026-10-30 [local: `/home/ezedikeevan/Desktop/blockchain/stellar/stellar-institutional-kit/projects/cl-lp-manager/PRIOR-ART.md`]; not re-checked today.

## Q6. Gaps nobody covers

- [Inference] **Depth across every venue the oracle reads.** Reflector's connector now ingests Aquarius and Sushi pools. Damper models the SDEX book only; Keel measures SDEX and classic AMM per asset. No one I found prices a fake feed across SDEX + classic AMM + Aquarius + Sushi CL together. P1 covers three of the four (it lacks Sushi CL).
- [Inference] **History of real pool configs.** Damper replays YieldBlox against a minimal pool; Keel replayed February. No one runs every past Blend pool config through ledger history to show how often a reserve was cheaper to attack than to lend against.
- [Inference] **An open, Horizon-free order book and path service that matches Horizon.** StellarIndex is Horizon-free but lists no book or paths; Horizon itself is end-of-life for features ([local: sdex-orderbook/PRIOR-ART.md]). Nobody else serves `/order_book` and `/paths` from ledger data.
- [Inference] **Volume for SDEX, the classic AMM, Sushi Stellar and Phoenix on DefiLlama.** Still missing upstream today.
- [Inference] **Concentrated-liquidity backtests for Stellar venues.** Peridot planned one; I found none published.
- [Inference] **A risk feed for Stellar curators.** Gami and Upshift curate about US$130M on Stellar with in-house methods. No vendor sells them Stellar depth or oracle-risk data, and the large curators (Steakhouse, Gauntlet, Sentora, Re7) are not on Stellar.
- [Inference] **A public, neutral risk read that SDF can point to.** SDF's guides point to closed vendors (Hypernative, Blockaid, ChainPatrol). No open per-pool risk page is linked from SDF material I read.
- [Inference] **Combining the four.** No competitor joins lending risk, depth, volume, CL history and a Horizon-free book in one place. The merge itself is the gap. The risk is that the parts are each matched by a focused rival (Damper, StellarIndex) before the whole is shipped.

## Q7. What contradicts the projects' PRIOR-ART.md (searched 2026-11-03)

- [Fact] **lending-risk-lab** said: "No one publishes a per-pool, per-reserve manipulability scan across every mainnet Blend pool." Damper now does this, created 2026-11-17 (after the search). Its scan is SDEX-only. — [gh: damper-backend](https://github.com/Dampper/damper-backend) (read 2026-11-27)
- [Fact] **lending-risk-lab** said Keel "does not enumerate Blend pools, read their reserve configs". On 2026-11-04 Keel published a factory census of all 12 Blend v2 pools with per-reserve supplied and borrowed amounts. It still does not join them to oracle configs in what I read. — [gh: Keel census](https://github.com/Keel-Official/keel-backend/tree/main/docs/evidences/2026-11-04-blend-v2-pool-census) (read 2026-11-27)
- [Fact] **lending-risk-lab** cited `Sahveli01/safe-oracle`. That repo URL now returns 404; the crate points to `Sahveli01/soroban-oracle-safety`. — crates.io and gh (read 2026-11-27)
- [Fact] **defillama-adapters** used the Stellar Expert `ledger-stats` API as "the independent cross-check" (free on 2026-11-03). Today `ledger-stats` and every other endpoint probed returns 402 at 0.1 USDC per call. — Stellar Expert probe (read 2026-11-27)
- [Fact] **sdex-orderbook** did not list StellarIndex (created 2026-07-15), a free, Apache-2.0, Horizon-free Galexie-based service that serves trades, VWAP and OHLC. It overlaps `/trade_aggregations`; it does not list `/order_book` or `/paths`. — [gh: StellarIndex](https://github.com/Stellar-Index/StellarIndex) (read 2026-11-27)
- [Fact] Not a contradiction but a change in context: Reflector now ingests Aquarius and Sushi pools (2026-10-09). P1's depth model and Damper's both predate or ignore the Sushi part. — [gh: reflector-stellar-connector](https://github.com/reflector-network/reflector-stellar-connector/commits) (read 2026-11-27)
- Confirmed unchanged: no Chaos Labs or Gauntlet Stellar work; Hypernative still shows only the Blend utilization example; no DefiLlama volume adapters for the four P2 venues; Stenion has not shipped depth (no push since 2026-10-07). cl-lp-manager's prior art was not re-checked in depth (Peridot and YARV repos not re-read).

## Not verified / open gaps
- Damper's live dashboard and its team; whether it is grant-funded.
- What Keel's "Deliverable 1" is for, and whether Keel's engine will join pool configs.
- Whether Reflector's Aquarius and Sushi support is live on mainnet nodes or only in the connector code.
- Hypernative, Blockaid, Kaiko and Alterscope prices; Hypernative's Stellar customer list.
- Whether Chaos Labs or Gauntlet have any Stellar plans (none found).
- LlamaRisk epoch-4 vote result.
- DefiLlama's yield "risk" tab content for Blend pools (HTTP 403).
- GeckoTerminal's Stellar DEX list (HTTP 429).
- The scope and launch date of SDF's "Stellar DeFi Hub".
- LendWise repo or site; Ortege and OrbitLens 2026 activity.
- Gami's and Upshift's Stellar strategies (which Blend pools they supply) and their risk method.
