# Liquidity and lending risk on Stellar: market sentiment and demand evidence (as of 2026-11-27)

Scope: is there real demand, in November 2026, for independent liquidity and lending-risk analysis on Stellar? How do builders, protocols, SDF, institutions and users feel about it? This note backs the merged project (working folder `liquidity-lending-risk/`). It joins four read-only parts:
- **lending-risk-lab** (base): a scanner for Blend lending pools. Per reserve it reads the oracle setup, measures the depth behind the feed (SDEX book, classic AMM, Aquarius), compares the cost of a +50% price push with the value borrowable, and flags manipulable reserves. Last capture 2026-11-08: 8 pools, 29 reserves, 0 flagged.
- **defillama-adapters**: DEX volume for SDEX, the classic Stellar AMM, Sushi Stellar and Phoenix, shaped as DefiLlama adapters (drafts, not posted).
- **cl-lp-manager**: a concentrated-liquidity (CL) backtester. Its own verdict: an active LP manager is not a business today.
- **sdex-orderbook**: SDEX order book, trade aggregations and paths rebuilt from ledger data, with no Horizon.

Labels used on every line:
- **[Fact]**: a measured or officially reported figure, or a document's own text.
- **[Company claim]**: self-reported by an interested party.
- **[Promotional/first-party]**: a vendor, protocol or foundation selling or advocating the thing it describes.
- **[Forecast]**: a projection.
- **[Opinion]**: someone's view.
- **[Inference]**: my reasoning, not a source's.

"Read 2026-11-27" means I opened the page, ran the `gh api` read, or queried the API today. "(search summary)" means I saw the claim only in search-engine output and did not open the source. Earlier local notes are cited by path; their sources were read on the dates those notes give. DefiLlama API figures were pulled at about 17:47 UTC on 2026-11-27. DefiLlama revises and reclassifies data, so later pulls can differ.

Parties selling something are flagged where they appear. The main ones: Blockaid, Hypernative, Sentora, Upshift, Gami Labs, RedStone and Reflector (security, vault, curation or oracle vendors); Script3 (Blend's developer); LlamaRisk and Chaos Labs (risk providers negotiating fees); WhaleHub (a Stellar yield protocol that publishes TVL analysis).

Local context used (all under `/home/ezedikeevan/Desktop/blockchain/stellar/`):
- `stellar-institutional-kit/projects/{lending-risk-lab,defillama-adapters,cl-lp-manager,sdex-orderbook}/README.md` and `PITCH.md`; `lending-risk-lab/PRIOR-ART.md`
- `zero-to-one-discovery/notes/`: `sdf_bullish_signals_2026-11-05.md`, `verify_round2_P083.md`, `mm_landscape_economics.md` and `mm_flow_measurement.md` (both 2026-10-25), `IDEA_REGISTER.md`, `scf_register_financial_D2.md`, `sdf_adopt_vs_build.md`
- Sibling note (competitors are covered there, not here): `stellar-institutional-kit/projects/liquidity-lending-risk/research_notes/Liquidity and lending risk market analysis/platform_competitors.md` (2026-11-27)

## 0. Takeaway summary

1. **Stellar DeFi is small, and it shrank this quarter.**
   - DefiLlama put Stellar at **$186.9M TVL** on 2026-11-27, 21st of all chains. That is up 17% on a year ago ($159.9M on 2025-11-27) but down 31% from the 2026-10-01 peak ($272.8M).
   - Blend V2 pools hold **$96.8M** (peak $173.1M on 2026-10-01). Only **$32.0M** is borrowed.
   - Stellar DEX volume on DefiLlama was **$53.5M over 30 days**, 0.02% of the $259.9B global figure. Aquarius is 99% of what DefiLlama counts.
   - Stablecoins on Stellar doubled in a year, to **$406.9M**. Most sit outside DeFi.
2. **The pain is real and recent.** Stellar had two DeFi losses in 2026, both in Blend's stack:
   - the YieldBlox drain (2026-02-22, $10.2M-$10.97M), a thin-market oracle push;
   - the Comet backstop exploit (2026-08-25, $717K), which left all Blend V2 pools "on ice".
   - Script3 published refund logs for YieldBlox suppliers five days later (2026-02-27), and validators froze about 48M XLM. The response shipped governance tools (an on-chain freeze, SLP-0006). It did not ship any public, continuous oracle-depth check.
3. **The attack class is steady, and it keeps hitting chains like Stellar.** DefiLlama lists **43 oracle-manipulation incidents in 2026 ($75.6M)**, against 18 in 2025 ($33.3M). Its total incident count rose just as fast, so the share is flat at about 12%. Five 2026 lending drains used a thin collateral market on a mid-size chain: Blend (Stellar), Rhea (NEAR), Bonzo (Hedera), Moonwell/MAMO (Base) and Nostra (Starknet). Together they cost about $50.6M.
4. **People pay for risk work, but only at scale.**
   - LlamaRisk asked Aave for $3.5M a year. Blend's borrowers paid **$4.16M of interest in a year**, which goes to suppliers, not a risk budget.
   - On Stellar the payers are curators and grants: Gami Labs ("Risk Curators") runs **$34.6M** there; SCF gave $120K to Oracle Shield and $136.5K to a stablecoin safety layer.
5. **SDF now asks for this work in writing.** Its DeFi security standards (2026-07-20) ask for "price deviation guards, time-weighted averages, multi-source consensus" and real-time monitoring. They also ask for liquidation simulations against "the liquidity that would realistically be available". SDF's Q3 report pitches RWAs that "be posted as collateral, lent, or borrowed against". But only about $2M of Blend's TVL sat in pools that accept RWA collateral (RedStone, as reported by crypto.news, 2026-08-27).
6. **Liquidity is thin, and people say so.** Reflector, after the drain: "impossible to quote adequate prices for a market fully handled by a single market-maker." Local measurements show stable SDEX flow is mostly bot dust. Sushi Stellar's $15.6M TVL made about $3.8K of LP fees in 30 days.
7. **Horizon's DEX endpoints have no replacement, and still have users.** SDF says Horizon is "nearing end-of-life". It has published no sunset date. RPC v2 is due for general availability on 2027-01-06. `/order_book`, `/paths` and `/trade_aggregations` have no RPC mapping. SDF's own wallet still calls Horizon `strictSendPaths`, and StellarTerm uses trade aggregations.
8. **DefiLlama visibility is a live, public complaint.** Soroswap's team said in a merged PR that $5.2M of real volume showed as about $24K for five months. SDEX, the classic AMM, Sushi Stellar and Phoenix still show no volume at all.
9. **[Inference] What this means.** Demand for independent risk analysis on Stellar is real but small. It is grant-funded and concentrated in a few buyers: curators, SDF and SCF, oracle teams, and Blend fork operators. The strongest timing argument is the fragmented Blend relaunch: V2.1 (2026-09-30) and BLNT V3 (2026-11-01, "awaiting independent security review"). Each new pool picks its own oracle. The honest weak points:
   - the scanner flagged 0 reserves on 2026-11-08;
   - only 1 of 8 pools then accepted new borrows;
   - Blend borrowing is $32M;
   - at least four other small teams are building in the same slot (see the sibling competitor note).

## 1. Stellar DeFi size and trend

### Takeaway
Stellar's DeFi base is about $187M and highly concentrated. It grew over 12 months, but it fell sharply after the October peak, mostly with the XLM price and with vault outflows. DEX volume is about $50M a month and is almost all Aquarius. Stablecoins grew fastest, but they sit mostly outside DeFi. Next to its peers, Stellar is mid-pack on TVL, ahead on stablecoins, and behind XRPL and Sui on DEX volume.

### Cited Findings

**Chain totals**
- [Fact] **Stellar chain TVL, DefiLlama `/v2/chains`**: $186.9M on 2026-11-27, ranked 21st. The neighbours were Stable ($187.0M, 20th) and NEAR ($138.3M, 22nd).
  - Source: [api.llama.fi/v2/chains](https://api.llama.fi/v2/chains), read 2026-11-27.
- [Fact] **Stellar TVL history, DefiLlama `historicalChainTvl/Stellar`**, daily points:

  | Date | TVL |
  |---|---|
  | 2025-11-27 | $159.9M |
  | 2026-02-21 | $175.0M |
  | 2026-02-23 | $154.9M |
  | 2026-05-27 | $161.7M |
  | 2026-06-01 | $240.1M |
  | 2026-10-01 | $272.8M (series maximum) |
  | 2026-11-01 | $223.1M |
  | 2026-11-27 | $180.5M (a partial day; `/v2/chains` says $186.9M) |

  - The 12-month change is about +17%. The change from the peak is about -31%.
  - Source: [api.llama.fi/v2/historicalChainTvl/Stellar](https://api.llama.fi/v2/historicalChainTvl/Stellar), read 2026-11-27.
- [Fact] **Other chains for scale** (same API, same day): Cardano $44.4M, XRPL $30.4M, Algorand $25.0M, Hedera $20.4M, Solana $4.63B.

**Protocols on Stellar** (DefiLlama `/protocol/<slug>`, Stellar series; "-" means not listed then)

| Protocol (slug) | 2025-11-27 | 2026-02-21 | 2026-05-27 | 2026-10-01 | 2026-11-27 | Note |
|---|---|---|---|---|---|---|
| Blend Pools V2 (`blend-pools-v2`) | $75.8M | $97.1M | $96.7M | $173.1M | **$96.8M** | borrowed: $25.3M, $37.2M, $40.4M, $43.8M, **$32.0M** |
| Aquarius (`aquarius-stellar`) | $35.2M | $39.3M | $29.7M | $40.0M | **$35.1M** | peak $45.1M on 2026-08-27 |
| Soroswap AMM (`soroswap-amm`) | $6.98M | $4.08M | $1.16M | $1.26M | **$0.98M** | -86% in 12 months |
| Sushi Stellar (`sushi-stellar`) | - | - | $5.92M | $15.6M | **$16.2M** | listed 2026-05-12 |
| Phoenix DeFi Hub (`phoenix-defi-hub`) | $4.62M | $2.47M | $1.38M | $0.05M | **$0.05M** | -99% |
| FxDAO (`fxdao`) | $14.7M | $8.93M | $0 | $0 | **$0** | $0 since about May 2026 |
| DeFindex (`defindex`) | - | $1.32M | $1.37M | $19.9M | **$17.9M** | listed 2026-02-11 |
| Templar Lending, Stellar (`templar-lending`) | - | $5.43M | $4.82M | $13.7M | **$10.7M** | Stellar-borrowed $12.5M today |
| Templar Precept (`templar-precept`) | - | - | - | - | **$0** | listed 2026-11-04 |
| Stellar DEX (`stellar-dex`) | $20.8M | $16.3M | $13.4M | $17.8M | **$11.9M** | |
| Stellar AMM (`stellar-amm`) | - | - | $7.67M | $9.76M | **$5.97M** | listed 2026-05-18 |
| Curve Stellar (`curve-stellar`) | - | - | - | - | **$1.50M** | listed 2026-11-25 |
| Stellar DeFi Hub / Sentora (`stellar-defi-hub`) | - | - | - | $58.1M | **$63.0M** | $113.9M on 2026-10-27 |
| Upshift, Stellar (`upshift`) | - | - | - | $30.1M | **$97.2M** | jumped in late November |
| Gami Labs, Stellar (`gami-labs`, "Risk Curators") | - | - | - | $30.1M | **$34.6M** | its largest chain |

  - Source: `https://api.llama.fi/protocol/<slug>` for each slug above, read 2026-11-27. For example: [blend-pools-v2](https://api.llama.fi/protocol/blend-pools-v2), [aquarius-stellar](https://api.llama.fi/protocol/aquarius-stellar), [gami-labs](https://api.llama.fi/protocol/gami-labs).
- [Fact] **Blend V2 dropped $17.9M across the incident** (from $97.1M on 2026-02-21 to $79.2M on 2026-02-23). That includes the drained funds and later withdrawals.
  - Source: same API, read 2026-11-27.
- [Fact] **Not found on DefiLlama as Stellar protocols:**
  - **YieldBlox** is a Blend pool, counted inside Blend.
  - **Orbit** (the Stellar CDP): the only "Orbit" entries on DefiLlama are on other chains. I could not verify an Orbit TVL on Stellar.
  - Source: [api.llama.fi/protocols](https://api.llama.fi/protocols), read 2026-11-27.
- [Promotional/first-party] **WhaleHub (a Stellar yield protocol)**, "Stellar DeFi TVL in 2026" (updated 2026-11-01):
  - "Because Blend is 60% of the chain total, the XLM price explains much of Stellar DeFi's day-to-day movement."
  - About $151M of Blend's $162.8M on 2026-10-06 was XLM.
  - "Most of Stellar's stablecoins are used for payments, treasury and as tokenised funds, not deposited in DeFi."
  - "The concentration is the risk worth watching."
  - Source: [whalehub.io](https://whalehub.io/blog/stellar-defi-tvl-2026), read 2026-11-27.
- [Fact] **The lending-risk-lab capture (2026-11-08):** 8 pools, $152.2M supplied value ($151.9M of it in Fixed v2), 1 of 8 pools accepting new borrows.
  - Source: `/home/ezedikeevan/Desktop/blockchain/stellar/stellar-institutional-kit/projects/lending-risk-lab/PITCH.md`.

**DEX volume**
- [Fact] **DefiLlama Stellar DEX overview:**
  - 24h $0.647M; 7d $12.7M; **30d $53.5M**; 1 year $615.8M.
  - change_1m -35%.
  - Aquarius $52.9M of the 30d total (98.9%). Scopuly $1.18M, Soroswap $0.58M, Curve Stellar $769.
  - Monthly sums from the same series:
    - 2025: Oct $79.2M, Nov $54.8M, Dec $48.0M.
    - 2026: Jan $47.4M, Feb $35.4M, Mar $24.7M, Apr $23.1M, May $67.5M, Jun $89.2M, Jul $44.5M, Aug $36.6M, Sep $93.7M, Oct $52.4M, Nov (to the 27th) $46.0M.
  - The trend is flat-to-volatile, not growing.
  - Source: [api.llama.fi/overview/dexs/stellar](https://api.llama.fi/overview/dexs/stellar), read 2026-11-27.
- [Fact] **Other chains, DEX volume over 30 days** (same endpoint per chain, 2026-11-27): XRPL $198.0M, Cardano $44.4M, Hedera $38.8M, Algorand $13.6M, Sui $683.8M, NEAR $4.55B. Global $259.9B.
  - Source: `https://api.llama.fi/overview/dexs/<chain>` for each chain, and [api.llama.fi/overview/dexs](https://api.llama.fi/overview/dexs), read 2026-11-27.
- [Fact] **Fees on Stellar, DefiLlama 30d:**
  - Blend V2 pools $208.6K (1 year: $4.16M). Aquarius $94.6K.
  - Protocol revenue on all of Stellar was $499K over 30 days; Spiko accounts for $431K of it.
  - Source: [api.llama.fi/overview/fees/stellar](https://api.llama.fi/overview/fees/stellar) (with and without `dataType=dailyRevenue`), [api.llama.fi/summary/fees/blend-pools-v2](https://api.llama.fi/summary/fees/blend-pools-v2), read 2026-11-27.

**Stablecoins**
- [Fact] **DefiLlama stablecoins:**
  - Stellar holds $406.9M of USD-pegged coins (23rd of all chains), plus $22.2M EUR-pegged.
  - That is up from $198.7M on 2025-11-27 (+105%).
  - For comparison: XRPL $819.3M, Algorand $136.0M, Hedera $26.7M. The global USD-pegged total is $279.8B, so Stellar's share is about 0.15%.
  - Source: [stablecoins.llama.fi/stablecoinchains](https://stablecoins.llama.fi/stablecoinchains), [stablecoins.llama.fi/stablecoincharts/Stellar](https://stablecoins.llama.fi/stablecoincharts/Stellar), read 2026-11-27.
- [Company claim] **WhaleHub** counts about $919M of dollar stablecoins on Stellar. About $537M of that is Ondo's USDY, which DefiLlama files as an RWA rather than a stablecoin. "Only tens of millions of USDC sit in Blend, Aquarius, DeFindex and Stellar DeFi Hub."
  - Source: [whalehub.io](https://whalehub.io/blog/stellar-defi-tvl-2026), read 2026-11-27.
- [Promotional/first-party] **SDF Q3 2026 report:** stablecoin transfer volume of $25.1B in Q3, up 121% on the quarter. RWAs on Stellar passed $5B in early November. Stellar holds "12.7% of all tokenized RWAs".
  - Source: [stellar.org Q3 2026](https://stellar.org/blog/foundation-news/q3-2026-the-rail-put-to-work), read 2026-11-27. The page shows no date; local notes give 2026-11-16.

### Inferences
- [Inference] The addressable lending base for a risk tool is about $97M of Blend supply, $32M of Blend borrowing and $10.7M of Templar supply. On top of that sit about $100M-$160M of curated vault money that allocates into those markets. That is a small market, but a concentrated one: a handful of operators and curators control most of it.
- [Inference] DEX volume is too small and too Aquarius-heavy to fund a paid analytics product on its own. Liquidity data matters here as an input to lending risk, not as a product.

## 2. The YieldBlox aftermath

### Takeaway
The response was fast and well coordinated:
- Script3 paid supplier refunds within five days, from published lists;
- Tier-1 validators quarantined about 48M XLM;
- a later network vote (SLP-0006) moved the freeze into protocol config.

Reflector widened its price inputs the next day. But nobody shipped a public, continuous check of oracle depth per pool. Each party framed the loss as someone else's layer:
- Script3: the oracle;
- Reflector: the market;
- BlockSec: the pool operator;
- Rekt: "Nobody scopes reality".

Six months later, the Comet backstop exploit froze Blend V2 again, and recovery has fragmented into community forks.

### Cited Findings

**What happened**
- [Fact] **Rekt, 2026-02-27:**
  - Loss of about $10.97M: 1,000,196 USDC and 61,249,278 XLM, borrowed at 00:25 UTC on 2026-02-22.
  - The USTRY/USDC market had "Less than $1 in hourly trading volume", "Fewer than five USTRY tokens on the ask side" and zero trades for at least 10 minutes before.
  - The adapter "returned the latest price without a median or deviation check".
  - The Blend V2 audit ($125K Code4rena with Certora) "did not cover the oracle integration or illiquid collateral".
  - Closing line [Opinion]: "Auditors scope contracts. Nobody scopes reality."
  - Source: [rekt.news](https://rekt.news/yieldblox-rekt), read 2026-11-27.
- [Promotional/first-party] **Blockaid, 2026-05-20** (Blockaid sells on-chain monitoring):
  - About 48M XLM (about $7.3M) was "effectively quarantined onchain", 73% of the loss.
  - "Stellar Tier-1 validator operators deployed configuration changes to restrict transactions from those accounts."
  - The Blend wrapper "compared each new price only to the immediately preceding window. Since both consecutive windows reflected the manipulated price, the calculated deviation was zero."
  - The post closes by recommending real-time monitoring, which it presents as Blockaid's product.
  - Source: [blockaid.io](https://blockaid.io/blog/73-quarantined-how-blockaid-and-stellar-validators-contained-a-10m-price-manipulation-attack), read 2026-11-27.

**What each party said**
- [Promotional/first-party] **Script3 (Blend's developer):** "NO OTHER BLEND POOLS WERE AFFECTED. NO OTHER POOLS ARE VULNERABLE." Blend's contracts had no vulnerabilities (2026-02-23).
  - Source: quoted in [rekt.news](https://rekt.news/yieldblox-rekt), read 2026-11-27. Script3's post-mortem on X ([x.com/script3official](https://x.com/script3official/status/2029289721114051073)) returned HTTP 402 to my fetch and was not read.
- [Promotional/first-party] **Reflector (oracle provider):** its infrastructure was not compromised; it reported what the SDEX showed. It is "impossible to quote adequate prices for a market fully handled by a single market-maker."
  - Source: quoted in [rekt.news](https://rekt.news/yieldblox-rekt), read 2026-11-27.
- [Opinion] **BlockSec:** the cause was a misconfiguration by the pool operator (YieldBlox DAO), not a flaw in Blend V2's core contracts.
  - Source: [blocksec.com](https://blocksec.com/blog/yieldblox-dao-incident-on-stellar-oracle-misconfiguration-enabled-a-10m-drain) (search summary).
**Was the money recovered?**
- [Fact] **Script3's public remediation repo** (`script3/yieldblox-incident-remediation`, created 2026-02-25):
  - Refund logs are dated 2026-02-27 for EURC, XLM and USDC. A backstop (BLND-USDC LP) remediation followed on 2026-03-20.
  - My sum of the `aggregate_loss_*.csv` files: 982,544 USDC over 476 accounts, 59.62M XLM over 127, and 13,323 EURC over 61.
  - The README: "To see if your account was refunded, check the `*_remediation_log` for the asset you expected a refund for".
  - Source: [gh: script3/yieldblox-incident-remediation](https://github.com/script3/yieldblox-incident-remediation), read 2026-11-27 via `gh api`.
- [Fact] **Funding source not found.** The repo does not say who funded the refunds. I did not find an explanation of the funding in any source I could open.
- [Fact] **Sources disagree on the recovery figure.**
  - One search summary says the Script3 post-mortem claims "100% of funds lost due to the incident have been returned".
  - An independent analysis says about 65% was recovered.
  - The frozen 48M XLM was still locked (not returned) when SLP-0006 was written.
  - Source: search summary of [x.com/script3official](https://x.com/script3official/status/2029289721114051073) (not opened, HTTP 402).
- [Fact] **SLP-0006** "Freeze YieldBlox Exploit Stellar Accounts" (author Alex Mootz, created 2026-05-07, status Final):
  - It freezes three attacker accounts through CAP-0077 network configuration, replacing the overlay-layer block.
  - The same mechanism was reused in **SLP-0008** (2026-11-02) for a Mercado Bitcoin theft of about 6.7M XLM.
  - Source: [gh: stellar-protocol limits/slp-0006.md](https://github.com/stellar/stellar-protocol/blob/master/limits/slp-0006.md), [slp-0008.md](https://github.com/stellar/stellar-protocol/blob/master/limits/slp-0008.md), read 2026-11-27.
- [Opinion] **Critics read the freeze as centralization.** OGAudit argued that if a group of node operators can freeze funds at will, the network is fundamentally centralized.
  - Source: [ogaudit.com](https://ogaudit.com/crypto/stellar-xlm) (search summary).

**What changed afterwards**
- [Fact] **Reflector** merged "Implementation of pool data aggregation and stable pool support" on 2026-02-23, the day after the drain. It added "Contract asset and stellar liquidity pools support" (2026-04-06), rescaled `MIN_VOLUME` (2026-05-25) and added "Aqua and SushiSwap pools support" (2026-10-09). The feed now weighs AMM depth, not only the SDEX book.
  - Source: [gh: reflector-network/reflector-stellar-connector commits](https://github.com/reflector-network/reflector-stellar-connector/commits), read 2026-11-27.
- [Fact] **Blend's docs.**
  - Redstone was added to the "Well Known Oracles" list (2026-03-05).
  - The pool tutorial renamed `collateral_cap` to `supply_cap` (2026-07-27).
  - The oracle page still says only that feeds "should be aggregated across multiple sources" and that TWAPs "are preferable for high-volatility or low-liquidity assets". It sets no depth requirement and no liquidity floor.
  - Source: [gh: blend-capital/docs-v2](https://github.com/blend-capital/docs-v2/blob/main/pool-creators/selecting-an-oracle.md), read 2026-11-27.
- [Fact] **Blend's code and sample oracle did not change.** `blend-contracts-v2` has no new release since v2.0.0 (2025-04-14); its only 2026 commits are a licence change to MIT (2026-10-26). The sample `oracle-aggregator` was last pushed 2025-04-11.
  - Source: [gh: blend-capital repos](https://github.com/blend-capital), read 2026-11-27.
- [Fact] **The Comet exploit hit Blend's backstop next.** DefiLlama records CometDEX, 2026-08-25, $717K: a same-asset swap bug in the BLND:USDC pool that holds Blend's backstop.
  - A community proposal says the incident "left the current backstop unusable and caused all Blend V2 pools to go on-ice, disabling the creation of new borrowing positions".
  - Source: [api.llama.fi/hacks](https://api.llama.fi/hacks), read 2026-11-27; [gh: blend-contracts-v2 discussion #64](https://github.com/blend-capital/blend-contracts-v2/discussions/64), read 2026-11-27.
- [Fact] **Recovery is now community-led and fragmented.**
  - "Blend V2.1 contracts were deployed to mainnet by @Robeartt on 2026-09-30", and V2.1 markets were added to the Blend UI (comment by levinson, 2026-10-09).
  - Separately, "BLNT V3 is now live on Stellar mainnet" (2026-11-01). It is "awaiting independent sec[urity review]".
  - Other Blend V3 proposals: Zenith (2026-06-20) wants "borrow caps and better oracle configuration" and a "curator / credit layer on top of Blend". There are also proposals from XOXNO and others.
  - Source: [gh: blend-contracts-v2 discussions #57, #63, #64](https://github.com/blend-capital/blend-contracts-v2/discussions), read 2026-11-27.
- [Fact] **Independent tools appeared.**
  - OctoPos (crediolabs) "went live on Stellar to monitor Blend's lending pools" and detects "oracle anomalies and health risks", with alerts to a public Telegram channel (2026-06-17).
  - Source: [lumenloop.com](https://lumenloop.com/news/octopos-defi-risk-monitoring-stellar), read 2026-11-27.
  - Others are listed in the sibling competitor note: Damper (created 2026-11-17), Keel's Blend pool census (2026-11-04), Stenion and safe-oracle.

### Inferences
- [Inference] Mood among builders after February was "fix it ourselves", not "buy it":
  - forensic repos (DK27ss PoC, blnd-huntr);
  - at least five independent depth or oracle tools started between July and November;
  - fork-led relaunches.
  That is demand for the analysis. It is not evidence that anyone will pay for it.
- [Inference] Each new V2.1 or V3 pool picks its own oracle, and the code-level default (the sample aggregator) has not changed. So the YieldBlox exposure class remains possible pool by pool. That is the strongest argument for a routine scan.

### Gaps
- I could not read Script3's X post-mortem (HTTP 402) or any Discord. I found no public Reddit or forum thread on the YieldBlox mood. No logins were used.
- I did not find who funded the February refunds, or the final recovery figure.

## 3. Oracle-manipulation incidents across chains, 2025-2026

### Takeaway
Thin-market oracle pushes on lending markets recur on exactly the kind of chain Stellar is: mid-size, with long-tail collateral and a single on-chain price source. DefiLlama shows the count rising, but the total incident count rose just as fast, so the share is flat. In dollar terms the class is small next to key theft and exchange hacks. It is a steady, recurring class, not a fast-growing one.

### Cited Findings
- [Fact] **DefiLlama hacks database** (1,378 entries, latest 2026-11-24). Classification "Oracle Manipulation":

  | Year | All incidents | All losses | Oracle incidents | Oracle losses |
  |---|---|---|---|---|
  | 2022 | 185 | $3.63B | 27 | $240.6M |
  | 2023 | 197 | $1.63B | 26 | $40.2M |
  | 2024 | 217 | $1.67B | 23 | $63.1M |
  | 2025 | 148 | $2.72B | 18 | $33.3M |
  | 2026 (to 11-24) | 370 | $8.84B | 43 | $75.6M |

  - The oracle share of the incident count was 12.2% in 2025 and 11.6% in 2026.
  - The 2026 total includes a $6.36B "Binance CEX" entry (2026-10-29).
  - Techniques across all years: "Spot Price Manipulation" 134, "Oracle Misconfiguration" 19, "Stale Oracle Price" 8.
  - Source: [api.llama.fi/hacks](https://api.llama.fi/hacks), read 2026-11-27. Counts are my tally of the JSON.
- [Fact] **Lending drains in 2026 that used a thin collateral market** (same database):

  | Date | Protocol | Chain | Loss | What happened |
  |---|---|---|---|---|
  | 2026-02-22 | Blend Pools V2 (YieldBlox) | Stellar | $10.97M | USTRY pushed from about $1.06 to $106.74 |
  | 2026-04-16 | Rhea Lend | NEAR | $18.4M | "Oracle accepted attacker-created pool prices as legitimate" |
  | 2026-07-11 | Bonzo Lend | Hedera | $9.05M | "deposited 250 SAUCE tokens (~$5 worth)". "Hedera's network TVL dropped 40% within 24 hours" |
  | 2026-08-27 | Moonwell | Base | $8.7M | spot price of the "relatively illiquid MAMO token" |
  | 2026-09-17 | Nostra Money Market | Starknet | $3.5M | "price of NSTR in an illiquid onchain market"; the oracle response had "only two contributing sources" |

  - The five total about $50.6M.
  - Source: [api.llama.fi/hacks](https://api.llama.fi/hacks), read 2026-11-27.
- [Fact] **CertiK H1 2026:**
  - $1,315,676,432 lost across 344 incidents ($1.20B after returns).
  - The largest vectors were wallet compromise ($444.5M) and phishing ($366.3M). Code vulnerabilities had the most incidents: 204, $151.6M.
  - The page I read gives no oracle-manipulation line.
  - Source: [certik.com H1 2026](https://www.certik.com/skynet-report/certik-hack3d-h1-2026-report), read 2026-11-27.
- [Fact] **CertiK Q3 2026:** about $1.28B lost, against $822.3M in Q2. Oracle-related Q3 cases cited by ChangeNow include Moonwell (about $8.7M) and Tectonic ($120.4M affected, collateral price manipulation).
  - Source: [CertiK dashboard](https://www.certik.com/certik-report/dashboard), [ChangeNow](https://changenow.io/blog/q3-2026-crypto-hacks-report) (search summary).
- [Fact] **Curator-side failures** (Castle Labs, 2026-11-27):
  - Stream Finance (November 2025, $93M), where the oracle kept xUSD at $1 "while it traded 70-80% lower, blocking liquidations";
  - Resolv USR bad debt across 15 Morpho vaults (about $10M) and Fluid (about $21M).
  - Source: [castlelabs.io](https://castlelabs.io/research/institutional-vaults), read 2026-11-27.

### Inferences
- [Inference] The class is not "growing" as a share, so a pitch that says "oracle attacks are surging" would overstate it. The accurate pitch: a thin-collateral push drained a lending market on a mid-size chain about every two months in 2026, and Stellar was one of them.
- [Inference] Bonzo on Hedera is the closest parallel. One $5 collateral position and a 12-orders-of-magnitude price, and the chain lost 40% of its TVL in a day. Small chains feel these events as chain-level shocks. That gives foundations (SDF) a stake beyond the protocol's.

## 4. Demand for risk analytics

### Takeaway
Large lending protocols pay risk firms millions a year, and the curator market holds about $9B. But the big firms are cutting DAO work, and none of them works on Stellar. On Stellar the money comes from SCF grants, from curators who do their own risk work (Gami Labs, Sentora, Upshift), and from SDF standards that say what protocols "should" do. SDF and institutions talk about RWA collateral. Actual RWA collateral use in Stellar lending is tiny.

### Cited Findings

**What risk work costs elsewhere**
- [Company claim] **LlamaRisk to Aave**, "[ARFC] Renew LlamaRisk as Risk Service Provider - epoch 4" (2026-04-14; "updated compensation ask" 2026-05-04):
  - "$3.5M for one year, structured as $1.5M upfront and $2M streamed linearly." An earlier draft section reads "The $4M unified fee for a 1-year renewal covers V3, V4, and Horizon".
  - It cites the 2026-03-10 wstETH CAPO oracle failure and the Resolv exploit as reasons the scope has grown.
  - Source: [governance.aave.com/t/24446](https://governance.aave.com/t/arfc-renew-llamarisk-as-risk-service-provider-epoch-4/24446), read 2026-11-27 (Discourse JSON).
- [Company claim] **Chaos Labs left Aave in early April 2026.**
  - It reportedly said V4 "would require at least $8 million a year for risk work", above a $5M renewal offer.
  - Aave's CEO said Chaos sought sole-provider status and wanted Chainlink replaced.
  - Source: [theblock.co, 2026-04-06](https://www.theblock.co/post/396458) and [governance.aave.com "Chaos Labs Is Leaving Aave"](https://governance.aave.com/t/chaos-labs-is-leaving-aave/24386/9) (search summary).
- [Fact] **The curator boom** (Castle Labs, DefiLlama data, 2026-11-27):
  - 97 risk curators manage $9.02B; the top three hold 75%. Sentora is first at $2.71B (up from $1.95B on 2026-09-07). Steakhouse has $2.46B and Gauntlet $1.57B.
  - Gami Labs ranks 13th with $60.3M across chains.
  - Steakhouse earned "about $3 million a year on $2.13 billion", about 0.14%.
  - Source: [castlelabs.io](https://castlelabs.io/research/institutional-vaults), read 2026-11-27.

**Who does risk work on Stellar today**
- [Fact] **DefiLlama lists Gami Labs under "Risk Curators"**, with $34.6M on Stellar, its largest chain (Ethereum $20.0M). Upshift is listed under "Onchain Capital Allocator", with $97.2M on Stellar.
  - Source: [api.llama.fi/protocol/gami-labs](https://api.llama.fi/protocol/gami-labs), [api.llama.fi/protocol/upshift](https://api.llama.fi/protocol/upshift), read 2026-11-27.
- [Promotional/first-party] **Upshift**, "How USDC on Stellar works" (2026-09-24, updated 2026-10-22):
  - "Gami Labs allocates the deposits across Stellar protocols such as Blend and Aquarius."
  - The earnUSDC vault held about $25.5M on 2026-09-23.
  - "Lending pools on Stellar are isolated from one another", which it says kept the February exploit from spreading.
  - The page describes no oracle-depth checks for the vault's own allocations.
  - Source: [upshift.finance](https://www.upshift.finance/blog/usdc-on-stellar), read 2026-11-27.
- [Promotional/first-party] **Sentora** (the largest curator overall) runs curated vaults on Stellar through Stellar DeFi Hub, providing "vault curation, risk management, deployment parameters, and policy controls".
  - Source: [cryptonews.net](https://cryptonews.net/en/news/defi/33159910/) (search summary). DefiLlama: Stellar DeFi Hub $63.0M, read 2026-11-27.
- [Fact] **No Stellar engagement found for Gauntlet, Chaos Labs or LlamaRisk.**
  - Source: `/home/ezedikeevan/Desktop/blockchain/stellar/stellar-institutional-kit/projects/lending-risk-lab/PRIOR-ART.md` (2026-11-03); re-checked in the sibling competitor note (2026-11-27).

**SCF awards for risk and analytics**
- [Fact] **Stellar Oracle Shield (Sun Zu Lab), SCF #43: awarded $120.0K.** It is "an oracle risk monitoring and circuit-breaker infrastructure layer", per asset pair from SDEX data. Mainnet deployment was due 2026-09-11, with "One named-partner production integration". The repo was last pushed 2026-11-20 and has 0 stars.
  - Source: [communityfund.stellar.org](https://communityfund.stellar.org/submissions/recQ4g4OKMNXnHQX4), read 2026-11-27; [gh: sunzu-lab/stellar-oracle-shield](https://github.com/sunzu-lab/stellar-oracle-shield), read 2026-11-27.
- [Fact] **"A Stablecoin Safety Layer for Stellar" (Bluechip), SCF #44: awarded $136.5K.** It covers stablecoin risk ratings and automated wallet scoring.
  - Source: [communityfund.stellar.org](https://communityfund.stellar.org/submissions/recbX8pYYdcArFEPe), read 2026-11-27.
- [Fact] **SCF #41 funded two competing DeFi position APIs**, OctoPos ($120K) and Orion ($122K). An SDF engineer later built Blend positions into SDF's own `wallet-backend`.
  - Source: `/home/ezedikeevan/Desktop/blockchain/stellar/zero-to-one-discovery/notes/sdf_adopt_vs_build.md`.
- [Company claim] **What builders budget for monitoring.** One SCF lending applicant (Lucent) budgets "Hypernative or similar monitoring solutions ... costing ~$25K per year". This is a rare stated price point for risk tooling on Stellar.
  - Source: `/home/ezedikeevan/Desktop/blockchain/stellar/zero-to-one-discovery/notes/scf_register_financial_D2.md` (SCF submission `recZeITw6WJDXb0u8`).

**SDF statements**
- [Promotional/first-party] **SDF, "Stellar DeFi Security Standards and Best Practices"** (Justin Rice, 2026-07-20):
  - "price deviation guards, time-weighted averages, multi-source consensus."
  - "Trust no single price feed for liquidation decisions if you can avoid it."
  - Liquidation simulations should use "the liquidity that would realistically be available."
  - "Concentration limits on collateral, liquidity, and counterparty exposure."
  - Real-time monitoring: "the goal is minutes to detection, not hours."
  - "approximately 5% of total user-facing liabilities as a first-loss resource."
  - It does not name YieldBlox or Blend.
  - Source: [stellar.org](https://stellar.org/blog/ecosystem/stellar-defi-security-standards-and-best-practices), read 2026-11-27; date from [lumenloop.com](https://lumenloop.com/news/stellar-defi-security-standards-best-practices), read 2026-11-27.
- [Promotional/first-party] **SDF strategy page:** "establishing Stellar as the best platform for competitive DeFi protocols"; "Ensuring markets are efficient, reliable and globally accessible"; "$1 billion in growth for network asset value".
  - Source: [stellar.org/foundation/strategy](https://stellar.org/foundation/strategy), read 2026-11-27.
- [Promotional/first-party] **SDF Q3 2026:** "Now it's what those assets can do: be posted as collateral, lent, or borrowed against without leaving the network." It cites a $1.13 cost for 50,000 BENJI transactions (Franklin Templeton) and the U.S. Bank USBDC pilot. It says nothing about DeFi TVL, Blend, oracles or the 2026 incidents.
  - Source: [stellar.org Q3 2026](https://stellar.org/blog/foundation-news/q3-2026-the-rail-put-to-work), read 2026-11-27.

**The RWA-collateral gap**
- [Fact] **RedStone's data, as reported by crypto.news (2026-08-27):**
  - Stellar RWAs grew from about $785M (January) to over $3B (July).
  - Blend held about $127M, and "Only slightly more than $2 million of that sits in pools that accept RWAs as collateral."
  - Source: [crypto.news](https://crypto.news/stellars-3b-rwa-market-faces-a-2m-defi-gap/), read 2026-11-27. RedStone sells oracles, so the framing serves its pitch.
- [Opinion] **Templar's CEO**, in the same article: "Listing a real-world asset as collateral works best if we can price it reliably around the clock."
  - Source: same, read 2026-11-27.
- [Fact] **PYUSD, Etherfuse and WisdomTree.**
  - I found no Blend market for PYUSD on Stellar; PYUSD's large lending deployment is Spark on Ethereum.
  - Etherfuse's USTRY (the YieldBlox collateral) and CETES are on Stellar, but I found no current Blend pool listing them.
  - WisdomTree's Stellar fund supply is tracked by DefiLlama from Horizon (PR #10753, 2026-11-07); I found no DeFi use of it.
  - Source: (search summary) for PYUSD and Etherfuse; [gh: dimension-adapters#10753](https://github.com/DefiLlama/dimension-adapters/pull/10753), read 2026-11-27.

### Inferences
- [Inference] On Stellar the buyers are SCF, SDF-adjacent programmes and curators, not lending DAOs. Blend has no risk budget; its interest goes to suppliers and the backstop. Curators such as Gami Labs, Sentora and Upshift need exactly this analysis. But they are firms with in-house risk teams, and they will want data feeds, not a dashboard.
- [Inference] SDF's standards create a "should" without a "must". An open, public scan that shows each pool against the SDF checklist (multi-source, depth versus borrowable, caps) maps directly onto SDF's text. That is the cleanest SDF-pull argument.
- [Inference] The institutional story (BENJI, USBDC, RWAs) does not yet reach lending. That makes the RWA-collateral angle a forecast, not current demand.

## 5. Liquidity and LP sentiment

### Takeaway
Thin liquidity is the root cause named in the one big Stellar exploit, and local measurements back it up. The LP side is unexciting: AQUA emissions exceed trading fees on many pools, and CL pools earn little. There is no loud public complaint thread about liquidity. The evidence is numbers and incident statements, not posts.

### Cited Findings
- [Promotional/first-party] **Reflector:** "impossible to quote adequate prices for a market fully handled by a single market-maker."
  - Source: quoted in [rekt.news](https://rekt.news/yieldblox-rekt), read 2026-11-27.
- [Fact] **Local measurement of SDEX stable flow, 30 days to 2026-10-25:**
  - EURC/USDC: $2.76M over 139,046 trades, median trade $0.38.
  - PYUSD/USDC: $1.08M, median $0.02.
  - Every local-currency stable traded under about $10K a month against USDC.
  - One account held 78% of in-band EURC/USDC offer depth. "Not one pair shows evidence of retail/payment flow."
  - Source: `/home/ezedikeevan/Desktop/blockchain/stellar/zero-to-one-discovery/notes/mm_flow_measurement.md`.
- [Fact] **Aquarius economics, 2026-10-24:**
  - About $629 a day of LP fees against about $911 a day of external rewards.
  - Fee yield on TVL was roughly 0.4% a year before emissions. Stable-pool yield is "mostly AQUA emission, not trading".
  - Source: `/home/ezedikeevan/Desktop/blockchain/stellar/zero-to-one-discovery/notes/mm_landscape_economics.md` (Aquarius API, unit assumption noted there).
- [Fact] **CL fee volume:**
  - Sushi Stellar earned about $3.8K of LP fees in 30 days on $15.6M TVL; 94% came from XLM/USDC.
  - Aquarius CL had $35.1M of volume and $45.6K of gross fees over 30 days.
  - The verdict: "kill the active LP manager as a business on today's numbers; keep the backtester."
  - Source: `/home/ezedikeevan/Desktop/blockchain/stellar/stellar-institutional-kit/projects/cl-lp-manager/README.md` (data 2026-10-04 to 2026-11-03).
- [Promotional/first-party] **SDF on Sushi's launch:** "the first concentrated liquidity DEX on Stellar", with PYUSD/USDC, XLM/USDC and USDY/USDC pools. I found no independent 2026 coverage of how Sushi Stellar was received. DefiLlama shows its TVL rising from $5.92M (2026-05-27) to $16.2M.
  - Source: [stellar.org](https://stellar.org/blog/ecosystem/what-the-defi-is-happening-on-stellar), read 2026-11-27; [api.llama.fi/protocol/sushi-stellar](https://api.llama.fi/protocol/sushi-stellar), read 2026-11-27.
- [Fact] **Market-making incentives.**
  - SCF's Stellar Liquidity Award: "a base award of $50K in XLM" plus a supplemental $50K, for audited, live financial protocols.
  - SCF's Hummingbot connector RFP drew three proposals, and all three were "Not Awarded".
  - Source: [SCF handbook, Stellar Liquidity Award rules](https://stellar.gitbook.io/scf-handbook/supporting-programs/stellar-liquidity-award/official-rules) (search summary); `/home/ezedikeevan/Desktop/blockchain/stellar/zero-to-one-discovery/notes/mm_landscape_economics.md`.
### Inferences
- [Inference] Thin liquidity is the risk input, not the product. Depth behind each oracle feed is what decides whether a lending market is safe. That is why the SDEX and AMM depth work belongs inside the lending scanner, not alongside it.
- [Inference] LP-facing tools (the CL manager) face weak sentiment and small fee pools. The backtester is useful evidence for grant reviewers and venues; it is not a revenue line.

## 6. Horizon deprecation sentiment

### Takeaway
SDF's position is clear in direction and vague on timing. Horizon is "nearing end-of-life", with no sunset date, and RPC v2 GA is planned for 2027-01-06. The three DEX endpoints that sdex-orderbook rebuilds have no RPC mapping. Real clients still call them, including SDF's own wallet. Public developer reaction is quiet: mostly docs clean-up issues, no protest thread.

### Cited Findings
- [Promotional/first-party] **SDF docs:** "Horizon is nearing end-of-life and will eventually be deprecated in favor of Stellar RPC and Portfolio APIs. While it will continue to receive updates to maintain compatibility with upcoming protocol releases, it won't receive new feature development."
  - Source: [developers.stellar.org/docs/data/apis](https://developers.stellar.org/docs/data/apis), read 2026-11-27 (via the stellar-docs MCP search).
- [Fact] **The migration guide's endpoint table has no row** for `/order_book`, `/paths/strict-send`, `/paths/strict-receive` or `/trade_aggregations`. The guide states: "Endpoints without mappings do not have a direct replacement in the RPC API ... consider partnering with an indexer."
  - Source: [developers.stellar.org migrate-from-horizon-to-rpc](https://developers.stellar.org/docs/data/apis/migrate-from-horizon-to-rpc), read 2026-11-27.
- [Fact] **No sunset date.** An SDF docs issue (opened 2025-03-04 by an SDF product lead) says: "our long-term vision is not broadly understood by the wider ecosystem." A triage comment of 2026-09-07 found "no public SDF post with a sunset date". The issue is still open.
  - Source: [gh: stellar/stellar-docs#1331](https://github.com/stellar/stellar-docs/issues/1331), read 2026-11-27.
- [Fact] **RPC v2 GA.** An SDF issue (2026-11-03) targets "the Jan 6, 2027 GA date" for RPC v2, with "full history, and queryEvents". Beta providers: Validation Cloud, Alchemy, Blockdaemon, QuickNode, InfStones. It plans to "Coordinate timing with the Horizon deprecation comms so the two stories don't collide."
  - Source: [gh: stellar/stellar-rpc#1177](https://github.com/stellar/stellar-rpc/issues/1177), read 2026-11-27.
- [Fact] **Who still calls these endpoints:**
  - SDF's Freighter wallet (renamed Varial) calls Horizon `strictSendPaths` in `horizonGetBestPath.ts`. That file was last changed 2026-07-02 ("Swap to New Token").
  - StellarTerm uses `tradeAggregation` (repo pushed 2026-11-24).
  - StellarRoute and Stellar Pathfinder call Horizon order books and paths (project notes, 2026-11-03).
  - My GitHub code search found no Horizon path or aggregation calls in LOBSTR's public repos. Their app code may not be public, so this is not proof either way.
  - Source: [gh: stellar/freighter horizonGetBestPath.ts](https://github.com/stellar/freighter/blob/master/extension/src/popup/helpers/horizonGetBestPath.ts), [gh: stellarterm/stellarterm](https://github.com/stellarterm/stellarterm), read 2026-11-27; `/home/ezedikeevan/Desktop/blockchain/stellar/stellar-institutional-kit/projects/sdex-orderbook/PITCH.md`.
- [Fact] **Data vendors are moving.**
  - Allium moved its Stellar datasets from Horizon to RPC (v2 tables by 2026-07-10).
  - A community project's ADR records the stellar/go library as archived in December 2025.
  - Stellar Expert's API now answers HTTP 402 (paid per request). That forced DefiLlama adapters to switch sources (PRs #10753, #10754, 2026-11-07).
  - Source: [docs.allium.so](https://docs.allium.so/changelog/deprecated-stellar-v1), [gh: StellarIndex ADR-0001](https://github.com/Stellar-Index/StellarIndex/blob/main/docs/adr/0001-horizon-deprecated.md) (search summary); [gh: dimension-adapters#10754](https://github.com/DefiLlama/dimension-adapters/pull/10754), read 2026-11-27.

### Inferences
- [Inference] With no date, nobody is forced to migrate the DEX endpoints yet. Demand for a Horizon-free order book is real but deferred. It will sharpen once SDF publishes Horizon deprecation comms after RPC v2 GA.
- [Inference] Stellar Expert's paywall and Horizon's end-of-life both push DEX data toward self-hosting or paid indexers. Inside the merged product, sdex-orderbook matters most as the scanner's own depth source. That removes the scanner's Horizon dependency.

## 7. DefiLlama visibility

### Takeaway
Stellar teams do care about DefiLlama numbers, and they fix them in public. SDEX, the classic AMM, Sushi Stellar and Phoenix still have no DefiLlama volume. Those four hold about $34M of TVL.

### Cited Findings
- [Fact] **DefiLlama's Stellar DEX volume list** has Aquarius, Scopuly, Soroswap AMM and Curve Stellar with numbers, and Allbridge Classic and LumenSwap with none. `summary/dexs` returns "not found" for `stellar-dex`, `stellar-amm`, `sushi-stellar` and `phoenix-defi-hub`.
  - Their TVL today: Stellar DEX $11.9M, Stellar AMM $5.97M, Sushi Stellar $16.2M, Phoenix $0.05M.
  - Source: [api.llama.fi/overview/dexs/stellar](https://api.llama.fi/overview/dexs/stellar), `https://api.llama.fi/summary/dexs/<slug>`, read 2026-11-27.
- [Company claim] **Soroswap's team (PR by esteblock, merged 2026-10-22):** volume "ha[s] shown about $0 since 2026-05-24 ... about $5.2M of real volume shown as about $24k". A second PR asks "please list Soroswap Aggregator".
  - Source: [gh: dimension-adapters#10334](https://github.com/DefiLlama/dimension-adapters/pull/10334), [#10335](https://github.com/DefiLlama/dimension-adapters/pull/10335), read 2026-11-27.
- [Fact] **Other Stellar listings added in 2026 by third parties:**
  - LumAgg (aggregator, 2026-07-30), Alula fees (2026-10-25), Upshift Stellar fees (2026-11-22), XOXNO aggregator (2026-11-23);
  - a "fix stellar ... spikes" PR (2026-09-16);
  - an open issue saying Defa's published volume "is a revolving loop" (#10058, 2026-10-10).
  - I found no PR or issue for SDEX, Stellar AMM, Sushi Stellar or Phoenix volume.
  - Source: [gh search: DefiLlama/dimension-adapters "stellar"](https://github.com/DefiLlama/dimension-adapters/pulls?q=stellar), read 2026-11-27.
### Inferences
- [Inference] The defillama-adapters slot is still open, and it is cheap to fill. But its value is visibility for Stellar, not revenue. It fits the merged product as a public-good credential and as a source of verified volume inputs for depth and risk.

## 8. What this means for the merged product (Inference)

1. **[Inference] Demand exists, and it has a shape.** Four kinds of buyer have a stated reason to want independent oracle-depth and liquidity analysis on Stellar:
   - **Curators** allocating into Blend: Gami Labs $34.6M, Sentora/Stellar DeFi Hub $63.0M, Upshift $97.2M, DeFindex $17.9M.
   - **SDF**, whose standards ask for multi-source feeds, realistic liquidation liquidity and minutes-to-detection.
   - **SCF**, which has funded risk tools at $120K-$136.5K each.
   - **New pool operators** in V2.1 and BLNT V3, who pick their own oracle.
   The pull is pre-incident checks per pool, not generic monitoring. Monitoring is served by Hypernative, Blockaid and OctoPos.
2. **[Inference] The strongest five demand signals:**
   1. YieldBlox ($10.97M) was caused by exactly the thing the scanner measures: depth behind the feed versus value borrowable. Rekt's verdict, "Nobody scopes reality", names the gap.
   2. SDF's written standards (2026-07-20) ask protocols for multi-source price checks and realistic-liquidity simulations.
   3. A risk-curator layer exists on Stellar (Gami Labs, "Risk Curators", $34.6M) and is growing (Upshift $30M to $97M in November).
   4. Blend is being relaunched by community forks with unchanged oracle defaults. BLNT V3 is "awaiting independent sec[urity review]".
   5. Thin-collateral lending drains hit five mid-size chains in 2026 ($50.6M). Hedera lost 40% of its TVL in a day.
3. **[Inference] The three strongest anti-signals:**
   1. **Small and shrinking base.** $186.9M chain TVL, down 31% from the peak; Blend borrowing is $32.0M; Blend's yearly interest ($4.16M) is about one Aave risk contract.
   2. **Nothing to flag today.** 0 reserves flagged on 2026-11-08, and most pools are on ice, so a live demo shows "all clear". That is good news for users and weak news for a pitch.
   3. **Crowded and free.** Damper, Keel, Stenion, Oracle Shield and OctoPos all work this slot, and most are open source and free. The big risk firms are cutting DAO work, not adding Stellar.
4. **[Inference] Product framing that fits the evidence:**
   - Lead with the lending scanner plus its own depth source (SDEX book, AMMs and Sushi CL, since Reflector now reads Sushi).
   - Treat the DefiLlama adapters as a public-good credential and the CL backtester as LP evidence for grant reviewers.
   - Position the output as an open "SDF standards check per pool". Do not frame it as a monitoring service.
5. **[Inference] Watch list:** the funder of the February refunds and the final recovery figure; the BLNT V3 security review; V2.1 pool count and borrowing; Oracle Shield's mainnet status; SDF's Horizon comms around RPC v2 GA (2027-01-06); any DefiLlama PR for SDEX or Sushi Stellar volume; any public request by a Stellar curator for oracle-depth data.

## 9. Not searched or not verified

- **Social channels:** Stellar Discord, X threads, Reddit and the Stellar forum were not sampled; no logins were used. X posts returned HTTP 402 to fetches. Community mood comes only from public GitHub discussions, articles and governance documents.
- **Script3's post-mortem** (X) was not read. Its "100% returned" figure is a search summary only.
- **Who funded the YieldBlox refunds**, and whether the 48M frozen XLM was ever released or returned: not found.
- **Chainalysis** oracle-manipulation figures for 2026 were not found. CertiK's per-vector oracle figures were not on the page I read.
- **LOBSTR, StellarX and Scopuly** Horizon usage was not verified; their code may not be public.
- **No contact:** nobody was contacted, and nothing was posted, paid or signed up for.
