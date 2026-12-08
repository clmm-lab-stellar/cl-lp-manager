# Go-to-market evidence for liquidity-lending-risk (Blend pool risk scans, Stellar DEX volume and order-book data, CL LP backtests)

Research date: 2026-11-27. Each factual line cites a URL and says "read 2026-11-27", or "(search summary)" when I only saw it in search output. Dates in brackets are the source's own date where one is shown. Labels: [Fact] = checked against a primary page, API or repo. [Company claim] = what a firm says about itself. [Promotional/first-party] = marketing or SDF/vendor press. [Forecast] = someone's projection. [Opinion] = a named person's view. [Inference] = my reasoning, not a sourced fact. Nobody was contacted. Nothing was posted. No account was created.

Local context read first:
- `lending-risk-lab/PITCH.md`, `defillama-adapters/PITCH.md`, `cl-lp-manager/PITCH.md`, `sdex-orderbook/PITCH.md` (all 2026-11-08), plus each project's `DEPLOY.md` (2026-11-09) and `lending-risk-lab/PRIOR-ART.md` and `out/report.json` (capture of 2026-11-08, ledger 65,367,757);
- `zero-to-one-discovery/notes/scf_register_tooling_infra_D1.md` (2026-10-21);
- `zero-to-one-discovery/notes/scf_register_financial_D2.md` (2026-10-21);
- `zero-to-one-discovery/notes/sdf_bullish_signals_2026-11-05.md`;
- `zero-to-one-discovery/notes/integration_partner_feasibility.md`;
- `zero-to-one-discovery/notes/hackathon_inventory.md` (2026-10-29);
- the format of `confidential-stablecoin-kit/research_notes/.../gtm_evidence.md` (2026-11-24).

Project wording used throughout: the merged project is read-only on mainnet. It never signs or submits a transaction. Its manipulation costs are estimates of moving every modelled venue +50%, not floors on manipulating an oracle. Its flags mean "investigate", not "proof". The CL vault is testnet-only and unaudited. `sdx` path finding matches Horizon in 5 of 48 cases today, so `/paths` is not usable yet. Nothing here is a novelty claim.

## 0. Read this first: five facts that change the plan

### Takeaway
1. The buyers with money on Stellar are no longer only Blend pool admins. About $82M sits in curated Upshift vaults run by two risk curators, Sentora and Gami Labs. Their business is choosing where to lend. They are the most natural paying users of a per-pool, per-reserve risk scan.
2. Blend's v2 pools fell from $173.1M (2026-10-01) to $98.0M (2026-11-26) on DefiLlama. The main Fixed v2 pool was "on ice" in our 2026-11-08 capture. Pool operators are migrating to v2.1 pools. A migration is the moment a new oracle is chosen, and Blend oracles cannot be changed after a pool is created.
3. The YieldBlox drain was called a pool-operator configuration failure by BlockSec, and Script3 said no other pool was vulnerable. Our 2026-11-03 prior-art search found no routine, public check that joins each pool's oracle setup with the market depth behind it (Stenion scores oracle setup but defers depth; local `lending-risk-lab/PRIOR-ART.md`). That is the slot this project fills.
4. DefiLlama still lists no volume for the Stellar DEX order book, Stellar AMM, Sushi Stellar or Phoenix on 2026-11-27. Stellar adapters are merged within a day. The defillama-adapters work is still unclaimed and is the cheapest visible win.
5. StellarExpert's mainnet API now charges per call through x402 (0.002 to 0.1 USDC per call, by endpoint) or by plan ($40 to $340 a month), and Horizon's order-book, paths and trade-aggregation endpoints have no RPC replacement. Free, self-hostable DEX data now has a price anchor and a reason to exist.

### Cited Findings
- [Fact] DefiLlama Stellar TVL by protocol on 2026-11-27: Upshift $97.23M, Blend Pools V2 $96.91M, Stellar DeFi Hub $62.96M, Aquarius $35.09M, Gami Labs (category "Risk Curators") $34.57M, DeFindex $17.88M, Sushi Stellar $16.23M, Stellar DEX $11.9M, Templar Lending $10.74M, Stellar AMM $5.97M, Curve Stellar $1.5M, Soroswap AMM $0.98M, Phoenix DeFi Hub $0.05M. — [api.llama.fi/protocols](https://api.llama.fi/protocols) (read 2026-11-27)
- [Fact] A merged DefiLlama PR (2026-11-22) says Upshift's Stellar vaults hold "about $82M: Sentora USDC $45.9M, Gami earnUSDC $32.1M, Gami earnXLM $3.0M and Sentora XLM $0.8M". Sentora USDC earned about $10.4k a day at 8.3% APY. The oldest funded Stellar vault (Gami earnUSDC) dates from 2026-05-18. — [DefiLlama/dimension-adapters PR #11245](https://github.com/DefiLlama/dimension-adapters/pull/11245) (read 2026-11-27)
- [Fact] Blend Pools V2 TVL on DefiLlama: $95.6M (2026-02-20), $79.0M (2026-02-24, after the drain), $147.7M (2026-08-20), $173.1M (2026-10-01), $98.0M (2026-11-26). — [api.llama.fi/protocol/blend-pools-v2](https://api.llama.fi/protocol/blend-pools-v2) (read 2026-11-27)
- [Fact] Our 2026-11-08 capture: of 8 pools, only "Fixed v2.1" (`CBAKAZUE…`) is `admin_active` with borrowing on. "Fixed" v2 (`CAJJZSGM…`, $151.89M supplied) and "YieldBlox" v2 (`CCCCIQSD…`) are `on_ice`. — local `lending-risk-lab/out/report.json`. Blend's UI added "Support Blend v2.1 pools" on 2026-10-01. — [blend-ui PR #238](https://github.com/blend-capital/blend-ui/pull/238) (read 2026-11-27)
- [Fact] Blend docs: "Oracles CANNOT be changed after a pool is created, so please be very careful when selecting an oracle for a pool." — [blend-capital/docs-v2, pool-creators/selecting-an-oracle.md](https://github.com/blend-capital/docs-v2/blob/main/pool-creators/selecting-an-oracle.md) (read 2026-11-27)
- [Fact] BlockSec (2026-02-26): "This was a pool-operator (YieldBlox DAO) configuration failure, not a Blend V2 core-contract flaw", and "lending pools must select and monitor price dependencies with strong manipulation resistance." — [BlockSec](https://blocksec.com/blog/yieldblox-dao-incident-on-stellar-oracle-misconfiguration-enabled-a-10m-drain) (read 2026-11-27)
- [Company claim] Script3, as quoted by Rekt (2026-02-27): "NO OTHER BLEND POOLS WERE AFFECTED. NO OTHER POOLS ARE VULNERABLE." — [Rekt](https://rekt.news/yieldblox-rekt) (read 2026-11-27)
- [Fact] DefiLlama Stellar DEX volume page, 2026-11-27: 24h total $647,237. Listed: Aquarius ($639,249), Scopuly, Soroswap AMM, Curve Stellar, Allbridge Classic, LumenSwap. No Stellar DEX, Stellar AMM, Sushi Stellar or Phoenix. — [api.llama.fi/overview/dexs/stellar](https://api.llama.fi/overview/dexs/stellar) (read 2026-11-27)
- [Fact] StellarExpert mainnet endpoints returned HTTP 402 on 2026-11-27. The `payment-required` header is an x402 v2 challenge: scheme `exact`, network `stellar:pubnet`, asset = the USDC contract `CCW67…MI75` (7 decimals), `areFeesSponsored: true`. Amounts seen: `/ledger/last` 20,000 (0.002 USDC); a contract `/events?limit=1` 110,000 (0.011 USDC); `/ledger/ledger-stats` 1,000,000 (0.1 USDC). — direct GETs to `api.stellar.expert` with curl (read 2026-11-27)
- [Fact] SDF's Horizon-to-RPC endpoint table has no row for `/order_book`, `/paths` or `/trade_aggregations`. It says: "Endpoints without mappings do not have a direct replacement in the RPC API ... please consider partnering with an indexer". It also says "Horizon is nearing end-of-life". — [developers.stellar.org migrate-from-horizon-to-rpc](https://developers.stellar.org/docs/data/apis/migrate-from-horizon-to-rpc) (read 2026-11-27)

## 1. Buyers and users, named

### Takeaway
The best near-term users are, in order: (1) the vault curators Sentora and Gami Labs, who allocate about $82M on Stellar; (2) Script3/Blend core and pool creators moving to v2.1 pools; (3) Templar, whose Blend fork Precept puts losses straight on lenders; (4) DeFindex/PaltaLabs, who route wallet deposits into Blend and already fix their own DefiLlama numbers; (5) Reflector, whose feed carried the manipulated price. On the order-book side, one open-source wallet (Freighter) and two routers (StellarRoute, Stellar Pathfinder) are confirmed to call Horizon DEX endpoints. Institutional issuers are context, not buyers: only Etherfuse has tokens confirmed as Blend collateral. Closed-source wallets (LOBSTR, Beans, Vibrant) could not be checked.

### Cited Findings

**Vault curators and allocators (most likely to pay)**
- **Sentora** (formerly IntoTheBlock). Why: it curates $46.7M of Upshift vaults on Stellar (PR #11245, section 0). [Company claim] A "Risk Framework ... governs every vault and protocol we curate". — [sentora.com](https://sentora.com/research/articles/how-sentora-manages-risk-in-defi) (search summary). [Promotional/first-party] Its Stellar vaults are offered through Stellar DeFi Hub (Ultrastellar) and yield.xyz; launch date not confirmed. — [cryptonews.net](https://cryptonews.net/news/defi/33159910/) (search summary). Reach: X `@SentoraHQ` ([DefiLlama metadata](https://api.llama.fi/protocol/sentora), read 2026-11-27); it posts in public DAO forums ([Morpho forum](https://forum.morpho.org/t/introducing-sentora/2102), search summary).
- **Gami Labs**. Why: $34.57M on Stellar, filed by DefiLlama under "Risk Curators" ("active curation & dynamic risk management"). — [api.llama.fi/protocol/gami-labs](https://api.llama.fi/protocol/gami-labs) (read 2026-11-27). [Promotional/first-party] Gami runs earnUSDC and earnXLM inside Upshift's Fordefi setup. — [fordefi.com](https://fordefi.com/customer-stories/how-gami-labs-curates-institutional-vaults-with-fordefis-policy-engine) (search summary). Reach: X `@GamiLabs`.
- **Upshift** ($97.2M on Stellar) hosts both. [Promotional/first-party] "a core vault provider on Solana and Stellar". — [The Block, 2026-05-14](https://www.theblock.co/post/401285/upshift-rolls-out-new-vault-platform-providing-bridging-capital-for-instant-rwa-redemptions) (search summary). Reach: X `@upshift_fi`, [docs.upshift.finance](https://docs.upshift.finance/llms-full.txt).
- [Inference] Where these vaults lend on Stellar was not verified. If they supply into Blend pools, "cost to move the oracle vs value borrowable" per reserve is what a curator needs before allocating. Check their strategy pages before any outreach.

**Blend core, pool creators and admins**
- **Script3 / Blend core.** Why: pools come from a public factory and each creator picks the oracle. Evidence of care:
  - [Fact] Script3 published a remediation log on 2026-02-25. — [script3/yieldblox-incident-remediation](https://github.com/script3/yieldblox-incident-remediation) (read 2026-11-27)
  - [Fact] Blend's docs list two "Well Known Oracles", Reflector and RedStone (RedStone added 2026-03-05), and recommend aggregating feeds. The user guide says "Ensure the pool's oracle contract is reliable" but offers no tool to check. — [selecting-an-oracle.md history](https://github.com/blend-capital/docs-v2/commits/main/pool-creators/selecting-an-oracle.md); [choosing-pools.md](https://github.com/blend-capital/docs-v2/blob/main/users/choosing-pools.md) (read 2026-11-27)
  - [Fact] Blend contracts v2 were relicensed to MIT on 2026-10-26 (PR #66). Script3's `auctioneer-bot` was pushed 2026-11-23. — `gh api` (read 2026-11-27)
  - Reach: Blend Discord `discord.com/invite/a6CDBQQcjW` and X `@blend_capital` (linked from the [docs-v2 README](https://github.com/blend-capital/docs-v2), read 2026-11-27); X `@script3official` (GitHub org profile).
- **Fixed pools** (Blend's flagship). $151.9M supplied in "Fixed" v2 at capture; "Fixed v2.1" is the only pool taking borrows. — local `out/report.json`; ids in [blend-utils mainnet.contracts.json](https://github.com/blend-capital/blend-utils/blob/main/mainnet.contracts.json) (read 2026-11-27).
- **YieldBlox DAO.** Its v1 pool is `frozen` and v2 pool `on_ice` (local capture). Its last governance repo is from 2021 (`gh api orgs/yieldblox/repos`). No post-incident governance post was found. [Inference] A case study, not a buyer, unless it relaunches.
- **Etherfuse pool on Blend v2.** [Fact] Stenion scores "the YieldBlox and Etherfuse pools on Blend V2". — [stenion-lab/stenion](https://github.com/stenion-lab/stenion) (read 2026-11-27). Our capture missed it because discovery is a subset (LRL-023). Fix that first.
- **Orbit CDP / Zenith.** [Fact] OrbitCDP SCF awards total $280K. — [communityfund.stellar.org/project/orbitcdp-pst](https://communityfund.stellar.org/project/orbitcdp-pst) (read 2026-11-27). The local register says Orbit was rebuilt on a Blend pool (`notes/scf_register_financial_D2.md`). `zenith-protocols` pushed its own `blend-contracts-v2` copy on 2026-11-19 (`gh api`). Reach: GitHub only found.
- **Templar / Precept.** [Fact] Precept is "Templar's fork of Blend v2" with the backstop switched off, so losses are "socialised pro rata to that reserve's b-dollar holders". "There is no official Precept market live yet." — [Templar-Protocol/precept](https://github.com/Templar-Protocol/precept) (read 2026-11-27). Templar Lending holds $10.74M on Stellar ([api.llama.fi/protocols](https://api.llama.fi/protocols), read 2026-11-27). [Promotional/first-party] Templar "added six real-world assets to its lending markets". — [SDF dev meeting 2026-04-16](https://developers.stellar.org/meetings/2026/04/16) (read 2026-11-27). Reach: X `@TemplarProtocol`; GitHub issues on `precept` (it has `docs/risks.md`).

**Backstop depositors and lenders**
- [Fact] Blend tells users a "Well-capitalized backstop" signals a safer pool. — [choosing-pools.md](https://github.com/blend-capital/docs-v2/blob/main/users/choosing-pools.md) (read 2026-11-27)
- [Fact] Blend's UI disabled pool joins and backstop deposits on 2026-08-25 (PRs #231, #232) and hard-coded a "reward zone pre comet incident" (#233). — [blend-ui](https://github.com/blend-capital/blend-ui/pulls?q=is%3Apr+is%3Aclosed) (read 2026-11-27). A secondary report says a Comet BLND-USDC pool exploit took about $717K. — [DailyCoin via edgeX, 2026-08-28](https://pro.edgex.exchange/en-US/news/article/stellar-tvl-falls-after-blend-exploit) (read 2026-11-27). Its claim that Blend TVL fell "to near zero" conflicts with DefiLlama ($150.9M on 2026-08-28); treat it as unverified.

**Oracle provider: Reflector**
- [Fact] Rekt quotes Reflector: "it's impossible to quote adequate prices for a market fully handled by a single market-maker". — [Rekt](https://rekt.news/yieldblox-rekt) (read 2026-11-27)
- [Fact] SCF awards $444.8K over four rounds. — [reflector-5w2](https://communityfund.stellar.org/project/reflector-5w2) (read 2026-11-27). The GitHub org lists `info@stellar.expert` and X `@in_reflector`; it pushed a connector on 2026-11-26. — `gh api orgs/reflector-network` (read 2026-11-27)
- [Inference] Reflector and StellarExpert share a contact address, so likely a team. Reflector is a partner (we measure its inputs) and, through StellarExpert's paid API, a possible data competitor.

**DEXs and aggregators**
- **Aquarius.** Largest Stellar DEX on DefiLlama ($52.9M volume in 30 days). — [api.llama.fi/overview/dexs/stellar](https://api.llama.fi/overview/dexs/stellar) (read 2026-11-27). SCF total $391K. — [aquarius-l4a](https://communityfund.stellar.org/project/aquarius-l4a) (read 2026-11-27). [Promotional/first-party] Crossed $50M TVL; "investing in documentation". — [dev meeting 2026-04-23](https://developers.stellar.org/meetings/2026/04/23) (read 2026-11-27). Reach: X `@AquariusDeFi`, docs.aqua.network.
- **Soroswap / PaltaLabs / DeFindex.** Evidence of care about public data:
  - [Fact] PaltaLabs merged "soroswap: read swaps from raw Stellar events (fixes $0 volume since May)" in one day. — [PR #10334](https://github.com/DefiLlama/dimension-adapters/pull/10334) (read 2026-11-27)
  - [Fact] It created `stellar-defi-dune-dashboard` on 2026-09-21 and forked DefiLlama `yield-server`. — `gh api orgs/paltalabs/repos` (read 2026-11-27). Its Dune dashboards got $25K in SCF #35 and later lapsed "due lack of payment for Dune Credits" (local `notes/scf_register_tooling_infra_D1.md`).
  - [Promotional/first-party] DeFindex, Blend and others returned "100% of lost funds" after YieldBlox. — [SDF blog](https://stellar.org/blog/ecosystem/what-the-defi-is-happening-on-stellar) (read 2026-11-27; undated)
  - Reach: X `@SoroswapFinance`, `@defindex_`, `@PaltaLabs`; GitHub.
- **Sushi Stellar.** $16.2M TVL, no DefiLlama volume; `sushiswap-v3.ts` has no Stellar entry (`gh api`, read 2026-11-27). [Promotional/first-party] "Sushi is officially live on Stellar Mainnet". — [sushi.com blog](https://www.sushi.com/blog/sushi-is-live-on-the-stellar-network) (search summary; undated). Reach: X `@SushiSwap`; the PR itself.

**Wallets and routers that use Horizon DEX endpoints**
- [Fact] **Freighter**: `extension/src/popup/helpers/horizonGetBestPath.ts` calls `strictSendPaths`/`strictReceivePaths` (GitHub code search in `stellar/freighter`, read 2026-11-27). `@stellar/freighter-api` had 303,916 npm downloads in 30 days ([npm API](https://api.npmjs.org/downloads/point/last-month/@stellar/freighter-api), read 2026-11-27).
- [Company claim] **LOBSTR**: a regular swap "uses Stellar path payments, attempting multiple hops across SDEX/AMM markets". — [LOBSTR support, modified 2024-11-01](https://lobstr.freshdesk.com/support/solutions/articles/151000171346-what-is-smart-swap-) (read 2026-11-27). Its code is closed; its Horizon `/paths` use is not verified.
- [Fact] **StellarRoute**: its indexer "Syncs SDEX orderbooks and Soroban AMM pool states from Stellar Horizon API"; it lists "Loss of SDEX Explorer functionality without a clear replacement" as a problem; issue #1653 dealt with offers vanishing from Horizon. — [StellarRoute/StellarRoute](https://github.com/StellarRoute/StellarRoute) (read 2026-11-27)
- [Fact] **Stellar Pathfinder** (corridor-integrity monitor, 129 stars, created 2026-10-06) "Uses Stellar's `strict-send` pathfinding API". — [Stellar-Pathfinder/stellar-pathfinder](https://github.com/Stellar-Pathfinder/stellar-pathfinder) (read 2026-11-27)
- [Fact] **StellarBroker**: multi-source router, SCF #33 $150K. — [stellarbroker-abg](https://communityfund.stellar.org/project/stellarbroker-abg) (read 2026-11-27). Its routing graph is private (local `sdex-orderbook/PITCH.md`).
- **Beans, Vibrant**: Beans has $490.2K of SCF awards ([beans-app-noa](https://communityfund.stellar.org/project/beans-app-noa), read 2026-11-27). Whether either calls `/paths` is not verified.


**Auditors (a channel, not payers)**
- [Fact] SDF's Audit Bank pre-approved firms: Certora, Code4rena, Halborn, Oak Security, OtterSec, Runtime Verification, Spearbit + Cantina, Veridise, Zellic, plus newer firms (Arda, Adevar Labs). — [Audit Bank official rules](https://stellar.gitbook.io/scf-handbook/supporting-programs/audit-bank/official-rules) (read 2026-11-27). Certora's Blend v2 assessment (April 2025) sits in Blend's docs repo.
- [Fact] Halborn (2026-02-26) recommended "minimum liquidity thresholds, volume requirements, circuit breakers, and multi-source price aggregation". — [Halborn](https://www.halborn.com/blog/post/explained-the-yieldblox-hack-february-2026) (read 2026-11-27)

**Institutional issuers whose tokens are or could be collateral**
- **Etherfuse (CETES, USTRY)**: both were reserves in the YieldBlox v2 pool (local capture). Etherfuse is on SCF's Integration list ([integration list](https://stellar.gitbook.io/scf-handbook/scf-awards/build-award/integration-track/integration-list), read 2026-11-27). Thin markets in its tokens were the attack surface.
- **Franklin Templeton (BENJI), WisdomTree, Ondo (USDY)**: no Stellar lending use found for any. BENJI: $654M AUM on Stellar per SDF's case study ([stellar.org](https://stellar.org/case-studies/franklin-templeton), search summary). gBENJI shows $0 DeFi active TVL ([DefiLlama](https://defillama.com/rwa/asset/gBENJI), search summary).
- [Inference] For issuers the message is "here is how cheap it is to move your token's price on Stellar today". That sells market making, not software. Use it as content.

**Prior art that could be a partner**
- [Fact] Stenion: open-source per-market `safetyScore` for Blend, Kinetic/K2 and Aquarius; 16 stars, MIT, created 2026-08-11 ([stenion-lab/stenion](https://github.com/stenion-lab/stenion), read 2026-11-27). Its roadmap defers depth-aware scoring (local `lending-risk-lab/PRIOR-ART.md`).

## 2. Funding routes

### Takeaway
SCF is the main route. SCF #46 closed submissions on 2026-11-09 and its community vote runs 2026-11-23 to 2026-12-03, so the next window is SCF #47 (dates not published). Build Awards go up to $150K in XLM, paid 10/20/30/40. The best fit is the Open Track (financial protocol tooling) for the risk scanner, plus a Public Goods Award (up to $50K per quarter, invite-only) for the free DEX data service. No open RFP covers DeFi risk, oracles or Horizon DEX endpoints. Comparable SCF awards for data and risk tools run $25K to $150K. DefiLlama listing is free. Meridian 2027 has no date yet.

### Cited Findings
**SCF rounds and structure**
- [Fact] SCF #46 is in Panel Review. Build Submission "TBD - November 9, 2026"; Panel Review 2026-11-11 to 11-19; Community Vote 2026-11-23 to 12-03; notification "TBD". — [communityfund.stellar.org/awards/recxrSMYwAl8vcglg](https://communityfund.stellar.org/awards/recxrSMYwAl8vcglg) (read 2026-11-27)
- [Fact] Earlier deadlines: #45 2026-08-16, #44 2026-06-14, #43 2026-04-26, #42 2026-03-15, #41 2026-02-08. Each round runs Interest Form (2 weeks), Submission (1 week), Panel Review (1 week), Community Vote (1 week). — [communityfund.stellar.org/awards](https://communityfund.stellar.org/awards) (read 2026-11-27). [Inference] At roughly 7- to 10-week spacing, SCF #47 likely opens its interest form in January 2027. Not announced.
- [Fact] SCF v7: Integration, Open and RFP tracks; Build Awards paid 10% on award, 20% at MVP, 30% at testnet, 40% at verified mainnet launch; non-referred projects go through AI prescreening. — [stellar.org/blog/ecosystem/introducing-scf-v7](https://stellar.org/blog/ecosystem/introducing-scf-v7) (read 2026-11-27; undated, references SCF #41)
- [Fact] "Awards are capped at $150,000 worth of XLM." "Requesting the maximum award amount is not expected." Lifetime cap $150K, with a case-by-case $300K. — [Budget & Deliverable Guidelines](https://stellar.gitbook.io/scf-handbook/scf-awards/build-award/budget-and-deliverable-guidelines); [SCF handbook](https://stellar.gitbook.io/scf-handbook) (read 2026-11-27)
- [Fact] Open RFPs today are "Web and API Analytics for Stellar Ecosystem Projects" and "XDR/CAP-Coverage Audit Tool and Indexer-Hardening Guide". The analytics RFP says "Unknown-to-SCF builders are not eligible". Neither covers DeFi risk, oracles or Horizon DEX data. — [RFP Track](https://stellar.gitbook.io/scf-handbook/scf-awards/build-award/rfp-track) (read 2026-11-27). [Inference] The XDR/indexer-hardening RFP overlaps `sdx`'s ledger replay and differential checker. Read it in full before SCF #47; it may be the one RFP where `sdx` fits.
- [Fact] Public Goods Award: "up to $50,000 in XLM* per proposal per quarter", for "key infrastructure and tools for ecosystem visibility, data, and governance". Invitation only; watch `#scf-governance` on the Stellar Developers Discord. Tranche 1 is 50% on approval. Voting by SCF Pilots via Soroban Governor (testnet, soft launch). — [Public Goods Award](https://stellar.gitbook.io/scf-handbook/supporting-programs/public-goods-award) and [official rules](https://stellar.gitbook.io/scf-handbook/supporting-programs/public-goods-award/official-rules) (read 2026-11-27)
- [Fact] Recent Public Goods recipients include Obsrvr Prism (Q3 '26 awarded; Q4 '26 "Awarded (50%)") and Stellarchain.io (Q2 and Q3 '26 awarded; Q4 '26 in community review). Amounts are not shown. — [obsrvr-prism-fvl](https://communityfund.stellar.org/project/obsrvr-prism-fvl); [stellarchainio-ypp](https://communityfund.stellar.org/project/stellarchainio-ypp) (read 2026-11-27)
- [Fact] Audit Bank covers "up to 100% of the audit cost" for SCF-funded "financial protocols, high-dependency data services, or high-traction dApps", with a 5% co-pay (refundable if findings are fixed), matching in about two weeks and scheduling in 3–6 weeks. — [Audit Bank rules and FAQ](https://stellar.gitbook.io/scf-handbook/supporting-programs/audit-bank/faq) (read 2026-11-27). [Inference] Only the cl-lp-manager vault would ever need this, and only if it goes to mainnet. The read-only scanner needs a method review, not a contract audit.

**SCF awards to comparable data, risk and oracle tools (amounts verified on SCF project pages, read 2026-11-27)**

| Project | Round(s) | Amount | What |
|---|---|---|---|
| Stellar DeFi Dune Dashboards (PaltaLabs) | #35 | $25.0K | Dune DeFi dashboards ([page](https://communityfund.stellar.org/project/stellar-defi-dune-dashboards-xn9)) |
| LedgersTax (StellarExpert team per local D1 note) | #35 | $96.0K | Horizon-free tax export ([page](https://communityfund.stellar.org/project/ledgerstax-hds)) |
| Token Terminal | #38 (also listed in #46) | $150.0K | standardized Stellar metrics ([page](https://communityfund.stellar.org/project/token-terminal-pdw)) |
| Orion DeFi Positions API | #41 (RFP) | $122.2K | health factor across Stellar DeFi ([page](https://communityfund.stellar.org/project/orion-defi-positions-api-fjy)) |
| Prices API RFP – CTX | #41 (RFP) | $138.0K | normalized price API ([page](https://communityfund.stellar.org/project/prices-api-rfp-ctx-1vo)) |
| Obsrvr Prism | #41 + Public Goods Q3/Q4 '26 | $80.0K + PG | data tooling ([page](https://communityfund.stellar.org/project/obsrvr-prism-fvl)) |
| Stellar Oracle Shield (Sun Zu Lab) | #43 | $120.0K | oracle health circuit breaker ([page](https://communityfund.stellar.org/project/stellar-oracle-shield-by-sun-zu-lab-vh0)) |
| Nectar Network (keepers for Blend auctions) | #42 | $75K | cites YieldBlox "only 2 pre-positioned bots" (local `notes/scf_register_financial_D2.md`) |
| Reflector | #15, #20, #26, #29 | $444.8K total | oracle ([page](https://communityfund.stellar.org/project/reflector-5w2)) |
| Mercury (Xycloo) | #19, #25 | $172.0K total | indexer ([page](https://communityfund.stellar.org/project/mercury-2xt)) |
| Alterscope | #24, #26 (#31 $150K not awarded) | $137.6K total | protocol risk scores ([page](https://communityfund.stellar.org/project/alterscope-soa)) |
| Hoops Finance | #29, #30 | $150.0K total | risk-assessed analytics ([page](https://communityfund.stellar.org/project/hoops-finance-5bw)) |

- [Inference] Precedent says a Stellar risk or data tool gets $25K–$150K. The two risk-scoring precedents (Alterscope, Hoops) were funded and then went quiet; reviewers will ask about maintenance. A plan that shows a payer for the hosted service after the grant answers that.

**Other SDF and ecosystem money**
- [Fact] No open SDF RFP on DeFi safety, oracles or a Horizon DEX replacement was found (see RFP list above). The local signals note says the Q1 RFPs were the Prices API and DeFi Positions API, both closed. — `notes/sdf_bullish_signals_2026-11-05.md`
- [Promotional/first-party] SDF's 2026 strategy names "competitive DeFi" and a north star of "Liquidity depth". — local `notes/sdf_bullish_signals_2026-11-05.md` (from stellar.org/foundation/strategy, page updated 2026-10-29)
- [Fact] No Blend or Script3 grant programme was found. Blend received a $50K SCF Liquidity Award ('24 Q1). — [communityfund.stellar.org/project/blend-mfy](https://communityfund.stellar.org/project/blend-mfy) (read 2026-11-27)
- [Fact] A third party opened a "[Partnership]" issue on `blend-ui` (#237, 2026-09-26) offering "pool health dashboards for LPs/backstop providers" funded by "Grant cycles". No reply is shown. — [blend-ui #237](https://github.com/blend-capital/blend-ui/issues/237) (read 2026-11-27). [Inference] Cold partnership issues on Blend's repos get no answer; use the Discord and a finished artefact instead.
- **DefiLlama listing (free).** [Fact] The PR template asks for name, X link, audits, website, logo, chain, category and oracle provider, says "we monitor all PRs", and says the UI can take 24 hours to update. — [pull_request_template.md](https://github.com/DefiLlama/dimension-adapters/blob/master/pull_request_template.md) (read 2026-11-27). No fee is mentioned anywhere in the repo.
- **Meridian 2027.** [Fact] meridian.stellar.org says "Thank you for another amazing Meridian! Check back for details on 2027 soon." No date or city is published. — [meridian.stellar.org](https://meridian.stellar.org/) (read 2026-11-27). Meridian 2026 was in Lisbon on 2026-10-28/29. — [cryptoast.fr](https://cryptoast.fr/evenements-crypto-web3-blockchain-nft/meridian-2026-stellar-28-10-2026/) (search summary)

## 3. Pricing precedents for risk and data services

### Takeaway
Big lending DAOs pay risk firms $0.25M to $3M a year, but prices fall where the work is automated: Gauntlet's proposed Compound fee for 2026–27 is $450K, down from $2.3M. Smaller deals are the honest anchor for Stellar: Chaos Labs at GMX about $220K a year, a $95K one-off risk dashboard for Venus, Hypernative monitoring at $24K–$60K a year. No Stellar protocol was found paying a risk firm; Stellar risk tools have been grant-funded. StellarExpert now sells its API at $40–$340 a month or per call over x402, and Stellar indexers charge $79 to $5,500 a month. Curators increasingly earn a share of yield instead of a fee. [Inference] Price a Stellar risk service in the low thousands of dollars a month per curator or pool family. Stellar's DeFi TVL is a few hundred million dollars, not tens of billions.

### Cited Findings
A helper agent read the pages below on 2026-11-27; I re-checked the StellarExpert per-call prices by curl. Curve forum figures are search-summary only (the forum returned 403).

**Fixed fees paid by DAOs to risk providers**
- [Fact] Gauntlet at Aave: $2,000,000 a year in 2022; the 2023 renewal was cut to $1.6M. Gauntlet left on 2024-02-21, when the slot had a "current budget of 1.6m/year". — [Aave 2023 renewal](https://governance.aave.com/t/arfc-gauntlet-aave-renewal-2023/15380); [Gauntlet is leaving Aave](https://governance.aave.com/t/gauntlet-is-leaving-aave/16700) (read 2026-11-27)
- [Fact] Gauntlet at Compound: "fixed fee of $2,000,000" (2023), "$2.3M fixed" (2025-09 to 2026-09). The Year 6 proposal (2026-10-15) is "$450,000 fixed" because Gauntlet "automated much of its monitoring, parameter review, and reporting"; not yet voted. Yearn Curation bid "$300,000 annually" (2026-10-20). — [comp.xyz/t/4638](https://www.comp.xyz/t/4638), [/7200](https://www.comp.xyz/t/7200), [/8181](https://www.comp.xyz/t/8181), [/8188](https://www.comp.xyz/t/8188) (read 2026-11-27)
- [Fact] Chaos Labs at Aave: entered in 2022 with a "$500,000 flat engagement fee"; renewed at "$3,000,000 USD" a year from 2025-07-13. — [2022 proposal](https://governance.aave.com/t/updated-proposal-chaos-labs-risk-simulation-platform/10025); [2025 renewal](https://governance.aave.com/t/chaos-labs-x-aave-dao-early-renewal-proposal/22346) (read 2026-11-27). [Company claim] It left on 2026-04-06: "Our budget was $3 million, roughly 2% of protocol revenue"; it says it needed "$8 million". — [Chaos Labs is leaving Aave](https://governance.aave.com/t/chaos-labs-is-leaving-aave/24386) (read 2026-11-27)
- [Fact] LlamaRisk at Aave: $250,000 for 6 months (2024-04), then $400,000 for 6 months, "$1m for one year" (2025-04), and about 3.0M GHO plus 5,000 AAVE for epoch 4 (posted 2026-04-14). — [onboarding](https://governance.aave.com/t/arfc-onboard-new-risk-service-provider/17348), [epoch 3](https://governance.aave.com/t/arfc-renew-llamarisk-as-risk-service-provider-epoch-3/21666), [epoch 4](https://governance.aave.com/t/arfc-renew-llamarisk-as-risk-service-provider-epoch-4/24446) (read 2026-11-27)
- [Fact] Curve: LlamaRisk up to $725K for 2025–26, left 2026-06-30; yRisk approved 2026-09-02 at about $250K a year. — [gov.curve.finance/t/10489](https://gov.curve.finance/t/llamarisk-services-proposal-april-2025-2026/10489); [cryptobriefing](https://cryptobriefing.com/curve-dao-yrisk-risk-provider-crvusd-llamalend/) (search summary)
- [Fact] Chaos Labs at GMX: "$18,333/month" (about $220K a year). — [gov.gmx.io/t/4815](https://gov.gmx.io/t/proposal-treasury-swap-to-support-gmx-solana-expansion/4815) (read 2026-11-27; 2025-08-18)
- [Fact] Maker's Risk Core Unit: "230,000 DAI" a month (2022-03 to 2023-02). The page links Block Analitica dashboards but does not say Block Analitica ran it. No current Block Analitica or Sky fee was found. — [MIP40c3-SP56](https://mips-ipfs.makerdao.com/MIP40/MIP40c3-Subproposals/MIP40c3-SP56.md) (read 2026-11-27)
- [Fact] IntoTheBlock (now Sentora) asked Venus for "$95,000" for a risk dashboard and API, paid by milestone. — [community.venus.io/t/3112](https://community.venus.io/t/proposal-intotheblock-economic-risk-explorer/3112) (read 2026-11-27; 2022-10-27)

**Revenue-share and curation models**
- [Fact] Morpho curators: performance fee "Capped at 50% of the generated interest"; Vaults V2 management fee "Capped at 5% per year". — [docs.morpho.org](https://docs.morpho.org/curate/concepts/fee.md) (read 2026-11-27)
- [Company claim] Sentora's Aave V4 proposal: revenue "50% to the Aave DAO and 50% to Sentora… zero operating costs borne by the Aave DAO" (ARFC, 2026-09-28). — [governance.aave.com/t/25723](https://governance.aave.com/t/25723) (read 2026-11-27)
- [Fact] Upshift's Stellar vaults carry performance and management fees (DefiLlama adapter). — [PR #11245](https://github.com/DefiLlama/dimension-adapters/pull/11245) (read 2026-11-27). [Inference] A risk tool for Sentora or Gami is a cost line inside fees they already earn. That is easier to sell than a DAO retainer.

**Security monitoring**
- [Fact] Hypernative: OlympusDAO renewal "a $60K budget expenditure… for 12 months" ([forum.olympusdao.finance/d/4920](https://forum.olympusdao.finance/d/4920), read 2026-11-27; 2025-03-12); Beets at $24,000 a year (search summary). No public price list.
- [Fact] Hexagate (now Chainalysis), Blockaid and Forta Firewall publish no prices; Forta uses a "flat monthly fee" ([The Block](https://www.theblock.co/post/327244), read 2026-11-27). OpenZeppelin retired Defender on 2026-07-01 for open-source Monitor and Relayer plus a custom-priced managed service ([openzeppelin.com](https://www.openzeppelin.com/news/doubling-down-on-open-source-and-phasing-out-defender), read 2026-11-27). Tenderly alerts are custom-priced ([tenderly.co/pricing](https://tenderly.co/pricing), read 2026-11-27).

**Crypto data vendors and open-core**
- [Fact] CoinGecko API $0 / $35 / $129 / $499 / $999 a month, plus x402 at "$0.005 USDC per request" (not on Stellar). CoinMarketCap $0 / $29 / $79 / $299 / $699 a month. — [coingecko.com/en/api/pricing](https://www.coingecko.com/en/api/pricing), [docs.coingecko.com/docs/x402](https://docs.coingecko.com/docs/x402), [coinmarketcap.com/api/pricing](https://coinmarketcap.com/api/pricing/) (read 2026-11-27)
- [Fact] Dune: Analyst $75/mo (4,000 credits), Plus $399/mo (third-party page, "Price verified July 8, 2026"); Free is now "view-only and does not include monthly credits". — [comparedge.com](https://comparedge.com/tools/dune-analytics/pricing); [docs.dune.com](https://docs.dune.com/learning/how-tos/pricing-faqs) (read 2026-11-27). [Inference] This is why PaltaLabs' dashboards lapsed, and a reason not to make our adapters depend on Dune.
- [Fact] Kaiko (which acquired Amberdata), Talos Data (formerly Coin Metrics) and Allium publish no prices. — [Kaiko](https://www.kaiko.com/news/kaiko-acquires-amberdata-in-landmark-digital-asset-data-consolidation), [Talos](https://www.talos.com/our-solutions/data/overview), [Allium](https://www.allium.so/pricing) (read 2026-11-27)
- [Fact] DefiLlama: data free; Pro $49/mo; API "$300/month or $3,000/year" (a search snippet shows $250, so it may have changed). Token Terminal: Free, Pro $350/mo, API custom. — [docs.llama.fi/pro-api](https://docs.llama.fi/pro-api), [tokenterminal.com/pricing](https://tokenterminal.com/pricing) (read 2026-11-27)

**Stellar-specific**
- [Fact] StellarExpert plans: Stargazer free (non-commercial, 60 requests/min); Navigator $40/mo; Observer $180/mo; Astronomer $340/mo; Cosmographer custom, the only plan allowing resale or competing products. FAQ: "AI agents pay per request, no plan needed… x402". Testnet stays free. — [stellar.expert/pricing](https://stellar.expert/pricing) (read 2026-11-27 from the page code by the helper agent). Per-call prices seen by curl: 0.002 to 0.1 USDC (section 0).
- [Fact] Mercury: Dev free (testnet), Builder $79/mo, Pro $129/mo, Protocol custom. — [mercurydata.app/get-started](https://mercurydata.app/get-started) (read 2026-11-27)
- [Fact] Obsrvr: Launch about $99 plus usage; Builder $499/mo; Data Access $1,800/mo; Managed $5,500/mo; "nebu and flowctl are MIT-licensed and will always be free to self-host. You pay us only when you want us to run it." — [withobsrvr.com/pricing](https://www.withobsrvr.com/pricing) (read 2026-11-27)
- [Fact] Validation Cloud Stellar RPC: 50M compute units free a month, then $0.50 per 1M. — [docs.validationcloud.io](https://docs.validationcloud.io/v1/about/billing) (read 2026-11-27)
- [Company claim] LOBSTR takes "35% fee applied to the savings" Smart Swap finds over a regular path-payment swap. — [LOBSTR support](https://lobstr.freshdesk.com/support/solutions/articles/151000171346-what-is-smart-swap-) (read 2026-11-27)
- [Fact] No payment from Blend, Script3 or any Stellar protocol to a risk firm was found; Stellar risk tools were grant-funded (section 2).

**Pricing implications ([Inference])**
- Free: scanner, weekly public scan, DefiLlama adapters, self-hosted `sdx` (the Obsrvr and OpenZeppelin open-core pattern).
- Paid alerts and signed monthly reports per curator or pool family: $1K–$3K a month, between Stellar data plans and the smallest EVM risk deals.
- One-off pre-launch oracle and depth review for a new pool: $5K–$15K. Test with one pool creator before publishing a rate.
- Hosted `sdx` API: optional x402 per call at or below StellarExpert's prices; self-host stays free.

## 4. Distribution channels that worked for Stellar dev tools

### Takeaway
Stellar data and risk repos are small: tens of stars, not thousands. Stars are not the metric that moves funders here. What does move them is being used by a named protocol, a DefiLlama listing, and an SDF dev-meeting slot. The weekly SDF developer meeting features one ecosystem project per week and peaked around 380 live viewers. A Blend-themed hackathon has run before ($6K, 136 entrants). npm numbers show where developers really are: the Blend SDK gets about 24.6K downloads a month.

### Cited Findings
**GitHub stars and activity of comparable repos** (all `gh api`, read 2026-11-27)

| Repo | Stars | Forks | Last push | Licence |
|---|---|---|---|---|
| stellar/go-stellar-sdk | 1,383 | – | 2026-11-26 | Apache-2.0 |
| stellar/js-stellar-sdk | 695 | – | 2026-11-26 | Apache-2.0 |
| DefiLlama/dimension-adapters | 220 | 2,551 | 2026-11-27 | none |
| Stellar-Pathfinder/stellar-pathfinder | 129 | 125 | 2026-11-27 | Apache-2.0 |
| stellar-expert/stellar-expert-explorer | 81 | 47 | 2026-11-17 | MIT |
| stellar/stellar-rpc | 63 | 86 | 2026-11-27 | Apache-2.0 |
| stellar/stellar-etl | 40 | 21 | 2026-11-25 | Apache-2.0 |
| soroswap/core | 23 | 29 | 2026-11-24 | Apache-2.0 |
| blend-capital/blend-contracts-v2 | 20 | 26 | 2026-10-26 | MIT |
| stenion-lab/stenion | 16 | 10 | 2026-10-07 | MIT |
| reflector-network/reflector-contract | 12 | 7 | 2026-10-14 | MIT |
| StellarRoute/StellarRoute | 6 | 179 | 2026-11-24 | MIT |
| xycloo/zephyr-vm (Mercury) | 3 | 2 | 2026-11-24 | MPL-2.0 |
| sdex-orderbook/sdex-orderbook (ours) | 1 | 0 | 2026-11-09 | – |
| clmm-lab-stellar/cl-lp-manager (ours) | 0 | 0 | 2026-11-09 | – |


**Package downloads** (30 days to 2026-11-26, [api.npmjs.org](https://api.npmjs.org/downloads/point/last-month/@blend-capital/blend-sdk); 90 days for crates, [crates.io API](https://crates.io/api/v1/crates/blend-contract-sdk); read 2026-11-27)
- [Fact] `@stellar/stellar-sdk` 3,140,275; `@stellar/freighter-api` 303,916; `@creit.tech/stellar-wallets-kit` 140,985; `@blend-capital/blend-sdk` 24,565; `@soroswap/sdk` 13,874; `@defindex/sdk` 3,029; `@keel-official/mcp` 40.
- [Fact] crates: `soroban-sdk` 1,200,153 (90 days); `blend-contract-sdk` 11,556 (90 days); `safe-oracle` 6 (90 days).
- [Inference] Shipping the scanner as a small npm package that sits next to `@blend-capital/blend-sdk` (same `PoolOracle` vocabulary Blend's docs use) puts it where Blend integrators already are.

**Channels**
- [Fact] Stellar Developers Discord (`discord.gg/stellardev`) hosts `#scf-governance`, where Public Goods review periods are announced. — [Public Goods Award](https://stellar.gitbook.io/scf-handbook/supporting-programs/public-goods-award) (read 2026-11-27)
- [Fact] SDF's weekly developer meeting features one ecosystem project as guest (e.g. 2026-11-19 Stellar Go CLI, 2026-11-12 Stellar Registry, 2026-11-05 Koul, 2026-06-18 XCCY). — [developers.stellar.org llms.txt meeting index](https://developers.stellar.org/llms.txt) (read 2026-11-27). The 2026-07-16 meeting "peaked around 380 live viewers". — [meetings/2026/07/16](https://developers.stellar.org/meetings/2026/07/16) (read 2026-11-27). No risk or oracle tool has been a guest in 2026 per the index.
- [Fact] Blend Discord and X `@blend_capital` (above). Script3 runs the Soroban Governor Discord `discord.gg/mjaDazYJGq`. — [governance.script3.io](https://governance.script3.io/) (read 2026-11-27)
- [Fact] X accounts with Stellar DeFi audiences (from DefiLlama metadata, read 2026-11-27): `@StellarOrg`, `@blend_capital`, `@AquariusDeFi`, `@SoroswapFinance`, `@defindex_`, `@PaltaLabs`, `@TemplarProtocol`, `@GamiLabs`, `@SentoraHQ`, `@upshift_fi`, `@stellardefihub`, `@in_reflector`, `@script3official`. Follower counts were not checked.
- [Fact] Hackathons: "Stellar Hacks: Blend" (2025-06-18 to 07-07) paid $6,000 with 136 registrants and 39 submissions; 1st place was a Blend Pool Creator. "Stellar Hacks: KALE x Reflector" paid $12,000 (161 / 46). HackMeridian 2026 (Lisbon, 2026-10-25/26) had up to $30,000 XLM. — local `notes/hackathon_inventory.md` citing [dorahacks.io/hackathon/stellar-hacks-blend/winner](https://dorahacks.io/hackathon/stellar-hacks-blend/winner). No Stellar hackathon dated December 2026 or January 2027 was found (search summary, 2026-11-27).
- [Promotional/first-party] SDF ecosystem blog features DeFi round-ups that cite DefiLlama numbers (Blend "$80 million in TVL according to DeFiLlama"; Aquarius "over $40 million"). It also mentions "an upcoming Stellar DeFi Hub for tracking ecosystem progress". — [stellar.org blog](https://stellar.org/blog/ecosystem/what-the-defi-is-happening-on-stellar) (read 2026-11-27; undated). [Inference] Being on DefiLlama is how a Stellar number reaches SDF's own blog.

## 5. Upstream contribution paths

### Takeaway
DefiLlama is the fastest upstream path: Stellar adapter PRs are reviewed and merged in 0–2 days, and the rules are written down. Blend has no proposal forum for oracle changes: the pool admin decides, oracles are fixed per pool, and the realistic contribution is a doc PR to `blend-capital/docs-v2` and a check that pool creators run before deploying. Reflector has no public integration-docs page we could read. SDF says Horizon's DEX endpoints have no RPC equivalent and points developers to "partnering with an indexer", which is an open invitation for `sdx`.

### Cited Findings
**DefiLlama dimension-adapters**
- [Fact] Rules (AGENTS.md): new adapters must be `version: 2` with an explicit `pullHourly`, unless they use Dune ("Dune adapters must always be `version: 1`"); "Use on-chain data/event logs where possible"; no new npm dependencies; no `.js` files; always include `methodology`; the PR must pre-answer "Why do the numbers differ from the protocol's own dashboard?" and whether a refill is needed. — [AGENTS.md](https://github.com/DefiLlama/dimension-adapters/blob/master/AGENTS.md) (read 2026-11-27)
- [Fact] PR template: "Please enable 'Allow edits by maintainers'"; "No need to go to our discord ... we monitor all PRs". — [pull_request_template.md](https://github.com/DefiLlama/dimension-adapters/blob/master/pull_request_template.md) (read 2026-11-27)
- [Fact] Recent Stellar PRs and their time to merge (created → merged): #11266 XOXNO aggregator on Stellar, same day (2026-11-23); #11245 Upshift Stellar fees, same day (2026-11-22); #10754 and #10753, same day (2026-11-07); #10655 Defa, same day; #10411 Alula fees, 1 day; #10335 and #10334 Soroswap, 1 day; #10069 Allbridge classic rebuild, 7 days. Some outside PRs were closed unmerged (e.g. #10736, #10686). — `gh api search/issues` on `DefiLlama/dimension-adapters` (read 2026-11-27)
- [Fact] No adapter for Stellar DEX, Stellar AMM, Sushi Stellar or Phoenix (Stellar) volume exists on 2026-11-27: the `dexs/` folder has `curve-stellar`, `soroswap`, `stellarx` and a Solana `phoenix`; `sushiswap-v3.ts` has no Stellar entry. — `gh api repos/DefiLlama/dimension-adapters/contents/dexs` (read 2026-11-27)
- [Fact] DefiLlama maintainers already work around StellarExpert's paywall: #10754 "stellar active users: read from dune, stellar expert ledger stats now answer 402"; #10753 reads WisdomTree supply "from horizon". — PRs [#10754](https://github.com/DefiLlama/dimension-adapters/pull/10754), [#10753](https://github.com/DefiLlama/dimension-adapters/pull/10753) (read 2026-11-27). [Inference] A Horizon- and Galexie-based volume adapter that does not touch StellarExpert is exactly what they are moving toward.

**Blend / Script3**
- [Fact] Blend has no oracle-change process because "Oracles CANNOT be changed after a pool is created". Pool admins set risk parameters; some pools use "disabled public keys as the admin" and are immutable. — [selecting-an-oracle.md](https://github.com/blend-capital/docs-v2/blob/main/pool-creators/selecting-an-oracle.md); [choosing-pools.md](https://github.com/blend-capital/docs-v2/blob/main/users/choosing-pools.md) (read 2026-11-27)
- [Fact] The docs page already has a "Test the Oracle" step using `PoolOracle.load(...)` from the Blend JS SDK, and an "Oracle Adapters" section pointing to `blend-capital/oracle-aggregator`. Its last content change was a GitBook sync on 2026-04-22. — [docs-v2 history](https://github.com/blend-capital/docs-v2/commits/main/pool-creators/selecting-an-oracle.md) (read 2026-11-27)
- [Inference] The upstream path is: (1) a docs PR to `docs-v2` adding "Check market depth behind each feed" after "Test the Oracle", linking a one-command check; (2) offer the check as a pre-deploy step in Blend's pool-creator tutorial; (3) for Precept, an issue that links its `docs/risks.md` to a public scan of each official market once one exists.

**Reflector**
- [Fact] reflector.network renders client-side; no integration or pricing text was readable on 2026-11-27. The contract repo (`reflector-contract`, MIT, 12 stars) and the Stellar connector (`reflector-stellar-connector`, pushed 2026-11-06) are public. — `gh api orgs/reflector-network/repos` (read 2026-11-27). Local reading of connector v4.3.0: the feed weighs SDEX trades and AMM reserves (Aquarius, Sushi, classic pools). — local `lending-risk-lab/PITCH.md`
- [Inference] Contribution path: an issue on `reflector-stellar-connector` that shares our per-asset depth series and asks whether Reflector wants a liquidity floor flag per feed. Reflector said illiquid single-market-maker assets cannot be priced well; a public depth series lets it say which feeds are in that state.

**SDF Horizon replacement**
- [Fact] SDF: "Horizon is nearing end-of-life and will eventually be deprecated in favor of Stellar RPC and Portfolio APIs". The mapping table has no RPC method for order books, paths or trade aggregations, and says to consider "partnering with an indexer". — [migrate-from-horizon-to-rpc](https://developers.stellar.org/docs/data/apis/migrate-from-horizon-to-rpc) (read 2026-11-27)
- [Inference] Path: once `sdx` path parity is fixed (today 5 of 48), open a `stellar-docs` PR that adds `sdx` to the "Indexer Equivalent" column for `/order_book` and `/trade_aggregations` only, where it already matches 12 of 12 and 24 of 24. Do not list `/paths` until it matches.

## 6. Recommended go-to-market sequence

All items below are [Inference], grounded in the findings above. All outreach is drafted for the user; the user sends it. No agent posts or contacts anyone.

### First 90 days (to 2027-02-25)
1. **Fix the two credibility gaps first.** Full Blend pool discovery (LRL-023) so Fixed v2.1, Etherfuse and any Templar/Orbit-related pools appear; and the v1 oracle reads (LRL-024). Reason: the first question from Script3, Etherfuse or a curator will be "is my pool in it?" (section 1).
2. **Ship the DefiLlama volume PRs.** Stellar DEX + Stellar AMM first (Horizon, ready), built on the public lake or Horizon, never StellarExpert. Then Sushi Stellar from RPC events (AGENTS.md prefers on-chain over Dune). Expected review time is 0–2 days (section 5). This is the one public, third-party-verified artefact the project can earn fast.
3. **Publish a free weekly "Blend pool oracle-depth" page** (static, from the scheduled scan), with every number dated and flagged "estimate". Add a v2.1-migration view: for each new pool, oracle sources, depth behind each reserve, and cost to move vs borrowable.
4. **Draft (user sends) four messages:**
   - Script3 / Blend Discord: the docs-v2 PR adding a depth check after "Test the Oracle", plus a link to the scan of v2.1 pools.
   - Sentora and Gami Labs (X or their public forms): a one-page scan of the reserves their Stellar vaults touch, after verifying which pools those are.
   - PaltaLabs / DeFindex: offer the scan as a data input for DeFindex strategy selection, citing their own DefiLlama fix (#10334).
   - Stenion maintainers (GitHub issue): offer depth-cost numbers as an input to their deferred depth-aware scoring.
5. **Apply to SCF #47 (Open Track)** when the interest form opens, asking well under the cap (precedent: $25K–$150K). Milestones tied to the 10/20/30/40 tranches: discovery + scheduled scans; DefiLlama listings live; alerts; a named protocol using it.
6. **Request a guest slot at the SDF developer meeting** through the Stellar Dev Discord, using the YieldBlox backtest as the demo.

### By 6 months (to 2027-05-27)
1. **Alerts for curators and pool admins**: a reserve crossing the line (cost to move < value borrowable) triggers a webhook or email. Pilot with one curator or Script3 free, in exchange for a public reference.
2. **Ask for a Public Goods Award** (up to $50K a quarter) for the free public layer: DefiLlama adapters upkeep, the weekly scan page and the `sdx` order-book and trade-aggregation server. Public Goods requires prior community validation; the DefiLlama listings and a dev-meeting slot are that validation.
3. **`sdx` path parity**, then a `stellar-docs` PR listing `sdx` as an indexer equivalent for `/order_book` and `/trade_aggregations`. Draft base-URL switch notes for Freighter's `horizonGetBestPath.ts`, StellarRoute and Stellar Pathfinder (GitHub issues, user-sent).
4. **Keep cl-lp-manager as research**, as its own verdict says. Publish one 90-day CL fee report for Aquarius and Sushi; do not market the vault.

### By 12 months (to 2027-11-27)
1. **Paid tier for curators and institutional allocators** (see business model below), once at least one curator uses the alerts.
2. **Independent method review** of thresholds before anyone acts on flags commercially (lending-risk-lab "What launch needs").
3. **Meridian 2027 talk or side event** submission, once dates are posted.

### 12-month success metrics (targets, [Inference])
- DefiLlama: 3 Stellar volume adapters merged (Stellar DEX, Stellar AMM, Sushi Stellar); Phoenix optional.
- Coverage: 100% of Blend v2/v2.1 pools found by the factory scan, plus every official Precept market once live; scan refreshed at least daily.
- Users: 3 named protocols or curators using the scan or alerts (target list: Script3/Blend, Sentora or Gami, DeFindex), each with a public mention or a merged doc link.
- Upstream: 1 merged docs PR on `blend-capital/docs-v2`; 1 merged `stellar-docs` PR for `sdx` endpoints.
- Funding: 1 SCF Build Award (target $60K–$100K) and 1 Public Goods award.
- Revenue: 1 paying curator or allocator at $1K–$3K a month (see section 3 for the anchors), or the honest finding that none will pay.
- Engineering truth: `sdx` path parity at 48 of 48 on the published corpus; order book 12 of 12 and trade aggregations 24 of 24 kept on a nightly diff.
- Attention: 1 SDF dev-meeting guest slot; 1 SDF or Messari post citing a number from the project.

### Business-model sequence ([Inference])
1. **Free and open (months 0–6):** Apache-2.0 scanner, DefiLlama adapters, weekly public scan, self-hostable `sdx`. Funded by SCF Build. Goal: become the number people quote.
2. **Grant-backed public good (months 3–12):** Public Goods Award for the hosted free tier and the DefiLlama upkeep, which no single protocol will pay for.
3. **Paid alerts and reports (months 9–12+):** per-curator or per-pool-admin subscription for real-time alerts, custom thresholds and a signed monthly risk report. Price against section 3 anchors, far below EVM risk-provider retainers, because Stellar TVL is about $400M, not tens of billions.
4. **Pay-per-call data (optional):** expose `sdx` order-book and aggregation endpoints over x402, priced at or under StellarExpert's per-call prices (0.002 to 0.1 USDC), with the free self-hosted path kept. Only if usage shows demand.
5. **Not now:** running an active CL manager or a mainnet vault (cl-lp-manager's own verdict; audit and value gates).

## 7. Gaps and things not verified
- Which Blend pools the Upshift/Sentora/Gami Stellar vaults lend into. Must be checked before curator outreach.
- Whether LOBSTR, Beans or Vibrant call Horizon `/paths` (closed code).
- SCF #47 dates; Meridian 2027 dates; Public Goods award amounts per recipient.
- The Comet/backstop incident of August 2026: only one secondary article and Blend UI PR titles; no Script3 statement found.
- Blend's oracle wrapper deviation check during YieldBlox: Blockaid and Rekt disagree.
- Reflector's integration docs and any fees: the site did not render for us.
- Follower counts for the X accounts listed.
