# Risk engineering practices from other chains: what to copy, what went wrong

Research note for the liquidity-lending-risk tool (Blend pools, SEP-40 / Reflector, SDEX + AMMs, history replay, DEX volume, CL LP backtests).
Written 2026-11-28. All sources were read on 2026-11-28 unless marked otherwise.

**Labels**
- **[Fact]**: stated in a primary or near-primary source I opened and read (post-mortem, governance post, methodology doc, repo README, or a detailed incident write-up).
- **[Company claim]**: a vendor or protocol describing its own product or results. Not independently checked.
- **[Inference]**: my reasoning. It is not stated in any source.
- **(snippet only)**: I saw the claim only in a search-result summary and could not open the page. Treat it as unverified.

**Naming.** Engineering rules are called `RULE-01`…`RULE-15`, and sources are cited as `[R1]`…`[R52]` (Section 4). The two never share a name.

---

## Section 0: Engineering rules for our project (takeaways)

**RULE-01: One flag is one inequality: cost to move the price versus the value that move can extract, computed in both directions.**
- Upside attack: pump the collateral price and borrow against it.
- Downside attack: dump the price, trigger liquidations, and collect the bonus. Also, dump a borrowed asset.
- The break-even move comes from the reserve factors, not from a fixed percentage. Euler's oracle reports computed the required pump as 1/(collateral factor × borrow factor) − 1. For UNI at 0.66 × 0.94 = 0.6204, that is about +61.2% [R9] [Fact].
- For Blend, the analogue is 1/(c_factor × l_factor) − 1 [Inference].
- Chaos Labs recommends capping positions "whose profit could exceed attack cost" [R11] [Fact]. Webacy's PT-reUSD analysis applies the same test: if the benefit of forcing liquidations exceeds the cost of moving the oracle, the market is insecure [R36] [Fact].
- Today's single flag rule should be rewritten as this inequality, with each term exposed as its own field [Inference].

**RULE-02: Model the oracle's actual read path, not just "the venue".**
- Record the aggregation method (latest price, median, VWAP or TWAP), the resolution, the window, `max_age`, `max_dev` and the adapter for every reserve.
- In YieldBlox, the adapter "didn't take a median" and returned the latest price. Two poisoned entries at $106.74 sat beside two normal ones at $1.06 [R2] [Fact].
- When there is no median, the cheapest single input sets the cost. When there is a median, the attacker has to move a majority of inputs [R11] [Fact for median; Inference for the generalisation].

**RULE-03: Test persistence, not just the size of a single move.**
- The Blend oracle-aggregator's `max_dev` compares only "two consecutive price updates" [R5] [Fact].
- In YieldBlox, the inflated price persisted across two consecutive oracle updates. The deviation check failed because it compared each new price only with the previous window [R3] [Fact].
- Venus's BoundValidator rejected the THE price for about 37 minutes. It then accepted the manipulated price once the attacker, buying across several venues, made both feeds converge [R27] [Fact].
- The tool must therefore compute the cost to hold a price for N oracle periods, not just the cost to touch it once [Inference].

**RULE-04: VWAP- or trade-driven sources need a volume-based cost model and a "dead market" detector.**
- The YieldBlox SDEX USTRY/USDC market had these properties before the attack:
  - under $1 of hourly volume;
  - fewer than five USTRY on the ask side;
  - at least 10 minutes with zero trades;
  - effectively a single market maker.
- A buy of 0.05 USTRY against a resting sell order at 107 USDC set the price [R2] [Fact].
- Depth-based cost models undercount this badly. The cost is roughly the volume you must print at the target price to dominate the averaging window [Inference].
- Flag these conditions whatever the depth: unique makers ≤ 1, window volume below a set floor, or minutes since the last trade above a set ceiling [Inference].

**RULE-05: Never assume arbitrage refills the market unless you have measured it. Report a "no-arbitrage" bound and an "instant-arbitrage" bound.**
- Euler's simulator assumed the attacker is arbitraged back immediately [R8] [Fact].
- Chaos Labs argued that "it is unrealistic to expect arbitrage bots to hold liquid quantities" of thin tokens [R11] [Fact].
- For thin Stellar assets, the default should be the no-arbitrage bound. Arbitrage should be credited only where we can observe counterparties actively trading across venues [Inference].

**RULE-06: Walk the real liquidity shape, cheapest venue first. TVL is not depth.**
- "An attacker would select the lowest single asset liquidity pool, not the pool with the lowest TVL" [R11] [Fact].
- "Narrower liquidity is cheaper to manipulate than its wider counterpart" [R11] [Fact].
- Euler's grading penalised "uber-concentrated" and "skewed" liquidity profiles [R7] [Fact].
- Use exhaustion cost (the cost to buy out one side) as the hard upper bound [R11] [Fact].
- For Aquarius concentrated pools, Sushi CL and SDEX, walk ticks or offers. Do not use reserves × constant [Inference].

**RULE-07: Always publish the ratio of lending-market size to oracle-venue depth.**
- In PT-reUSD (Aug 2026), "the lending market was 7.5 times the size of the pool its oracle priced from". About $320k of trading led to about $36.1M of liquidations [R34] [R35] [R36] [Fact].
- Morpho and Aave supply caps are set in absolute terms, "rather than against pool depth" [R34] [Fact].
- Blend's utilization caps bound the extractable value, so the tool should include them in the "value at stake" term [R6] (snippet only) [Inference].

**RULE-08: Derived and composite prices get their own checks.**
- This covers exchange rates, share prices, PT discount curves and price products.
- Recorded failures of this kind:
  - **Cream:** the vault pricePerShare was inflated by donation [R41] (snippet only).
  - **Venus THE:** donations bypassed the supply cap [R27] [Fact].
  - **Moonwell cbETH:** the cbETH/ETH feed was never multiplied by ETH/USD, so cbETH was priced at about $1.12 [R28] [Fact].
  - **Aave CAPO wstETH:** a snapshot timestamp and ratio desynced, giving a 2.85% under-price [R20] [Fact].
- For these prices, the cost to manipulate is not DEX depth. Each needs a check specific to its pricing path, plus a unit sanity check against an independent reference price [Inference].
- Moonwell's monitoring flagged the cbETH error about 4 minutes after execution [R28] [Fact].

**RULE-09: Every flag ships with the inputs that produced it.**
- Each flag carries: ledger, timestamps, fixture SHA-256s, venue snapshots, oracle config, methodology version and assumption set. It must be reproducible offline.
- LlamaRisk's main complaint about the Chaos Labs risk oracle was "limited visibility into the methodology, and no ability to independently verify or override parameter updates". It also said it "lacked a mechanism to simulate, detect, flag, or block failures" [R19] [Fact].
- Morpho: token holders "approve risk parameter changes without the ability to verify them" [R25] [Fact].
- Our SHA-256 record/replay fixtures are already the right primitive. Every report should reference them [Inference].

**RULE-10: Golden incident regression suite, enforced in CI.**
- The YieldBlox replay must raise a flag at a ledger before the first borrow. Today we only check that a flag exists.
- Add synthetic replays of the other failure patterns in Section 2: single-maker VWAP, persistence past `max_dev`, composite-feed unit error, and donation-inflated rate.
- Add a "clean" set of healthy reserves to track false positives.
- Gauntlet calibrates against a real stress event (Black Thursday price path and liquidation delays) [R16] [Fact].
- LlamaRisk: running the CAPO update "against a forked mainnet environment" would have caught the wstETH error [R20] [Fact].

**RULE-11: Version the methodology, require two-person review, and bound threshold changes.**
- Steakhouse requires "at least two members" of its risk team to QC any market configuration before listing. Its automated config checks caught a misconfigured oracle (0.97 starting price against an expected 0.94) [R24] [Company claim].
- Aave's risk stewards cap each parameter change (`maxPercentChange`) and enforce a `minDelay` between changes [R22] (snippet only).
- Copy the idea: a flag threshold may change only through a versioned methodology file, a changelog entry and a re-run of the golden suite [Inference].

**RULE-12: State what is out of scope on every report.**
- Gauntlet's Aave assessment "assumes negligible oracle risk" [R16] [Fact]. Its FAQ says it addresses "Market Risk" only, with oracle risk out of scope [R17] [Fact].
- Block Analitica's Liquidity Risk Score likewise excludes oracle risk [R48] (snippet only).
- KiloEx (a permissionless price setter) [R44] (snippet only) and Stream xUSD (an off-chain fund-manager loss) [R32] [Fact] were not manipulation-cost problems.
- Our tool should print, on every report:
  - that it does not cover oracle admin-key compromise, issuer or credit risk, or contract bugs;
  - who can write to each oracle (Reflector node multisig, pool admin) [Inference].

**RULE-13: Unknown is not safe.**
- Gauntlet: "will not conduct simulations using fake data". It typically needs about 30 days of listing history first [R17] [Fact].
- Chainlink says new tokens lack the history needed for a full risk assessment, and that "Developers are solely responsible for monitoring and mitigating any potential market integrity risks" [R38] [Fact].
- Missing data should return `INSUFFICIENT_DATA`, which ranks above "pass" [Inference].

**RULE-14: Watch concentration and "frozen" prices, not just depth.**
- The Venus THE attacker held about 84% of the supply cap for months before striking. Afterwards, Venus added automated flagging of wallets approaching large shares of a cap [R27] [Fact].
- Euler markets on Plasma held $107M of xUSD collateral with the oracle "hardcoded at $1.27" while the market traded around $0.26. Positions "couldn't liquidate" [R33] [Fact, single commentary source].
- Our tool should add three checks:
  - share of collateral held by the top address;
  - oracle price compared with an independent market price;
  - "oracle price has not moved while venues moved" [Inference].

**RULE-15: Rank flags by time-to-exploit and print the fastest mitigation for each.**
- Moonwell's cbETH oracle fix needed a 5-day vote and timelock, and liquidations continued in the meantime [R28] [Fact].
- In Aave CAPO, an automated update caused liquidations of about 10,938 wstETH across 34 accounts before any human could act [R20] [Fact].
- Protocol response is slow and attacks are fast. A read-only tool adds most value by flagging early and naming the lever that can be pulled immediately, such as cap → 0, c_factor → 0, or pool status change [Inference].

---

## Section 1: What each team does (practices, method, source)

### Gauntlet (agent-based simulation; Aave, Compound, Morpho vaults)
- **Method.** Agent-based simulation of borrowers, suppliers and liquidators, "fit to on-chain and market data". The agents are stress-tested "against the real EVM bytecode that is used on mainnet". Gauntlet states that this reduces "the surface area for false negative safety results" [R15] [Fact].
- **Price paths.** Correlated multi-asset geometric Brownian motion. Correlations come from a short historical window (Dec 2020–Jan 2021). Gas comes from trailing 3-month distributions [R15] [Fact].
- **Liquidity.** "Market impact models trained on order-book (for centralized exchanges) and AMM (for decentralized exchanges) data". Gauntlet tracks both short- and long-term impact after each liquidation sale. "Scaled liquidity" means total collateral divided by average daily volume [R16] [Fact].
- **Calibration.**
  - Black Thursday (12 Mar 2020) price path and liquidation delays are inputs [R16] [Fact].
  - The baseline used "almost 6000 simulation runs" [R16] [Fact].
  - Parameter sweeps ran 15 simulations per setting [R15] [Fact].
- **Metrics.**
  - VaR: "expected insolvencies for a single day given a severe correlated market downturn". Scenarios are selected from historical maximum drawdowns and weighted by TVL [R17] [Fact].
  - LaR: expected liquidations under extremely adverse conditions [R17] [Fact].
  - Volatility: a 28-day Garman-Klass estimator [R17] [Fact].
- **Conservatism.**
  - "Conservative onboarding" [R17] [Fact].
  - About 30 days of history is needed before simulating a new asset [R17] [Fact].
  - No simulation with fake data [R17] [Fact].
- **Gaps they state themselves.**
  - "All analysis within this report assumes negligible oracle risk" [R16] [Fact].
  - Agent-based simulations "can be difficult to make both useful and accurate" [R16] [Fact].
- **Process artifact.** A "Blameless Post Mortem" thread on CRV (Aug 2023) tables every risk lever (freeze, LTV → 0, LT cuts, caps), what each does and does not do, and a dated timeline. It does not contain a root-cause section [R18] [Fact].
- **Not obtained.** Gauntlet's "Model Methodology" Medium post returned HTTP 403, so I could not read it.
- **Takeaway for us [Inference].** Copy the honesty about scope and the replay-against-real-code idea. Our replays run against real Soroban contract state through fixtures. Do not copy the omission of oracle risk: that gap is exactly where our tool sits.

### Chaos Labs (TWAP manipulation research, CAPO, Edge risk oracles; left Aave April 2026)
- **TWAP manipulation methodology** [R11] [Fact]:
  - The worst case for a 30-minute TWAP is about 144 Ethereum blocks.
  - Exhaustion cost is the upper bound on capital.
  - The analysis splits into a few-blocks regime (cost capped by exhaustion) and a many-blocks regime (cost falls towards moving spot to the TWAP).
  - Proposer control is modelled as binomial on staking-entity share. Consecutive-block probability "effectively hits 0 by 15 consecutive blocks".
  - A time-weighted median needs about half the blocks.
  - Limitations they state: "The process is fairly manual". Figures are an April 2023 snapshot. "No one-size-fits-all solution".
- **Recommendations to lending consumers** [R11] [Fact]:
  - Cap positions whose profit could exceed attack cost.
  - Avoid assets with a low exhaustion cost relative to LP TVL.
- **Testing tool.** `uniswap-v3-oracle-cli` sets TWAP observations on a Hardhat mainnet fork, so contracts can be tested against arbitrary oracle prices. The repo was archived on 15 Sep 2025 [R12] [Fact].
- **CAPO (Correlated Asset Price Oracle), Feb–Mar 2024.** CAPO prices LSTs and stablecoins from exchange rates with a growth cap (`maxYearlyRatioGrowthPercent`, `MINIMUM_SNAPSHOT_DELAY` of 7 or 14 days) [R21] [Fact].
  - Caps were calibrated on history, smoothed with a 14-day moving average, plus a standard-deviation buffer. Example: wstETH moved from 8.72% to 9.68%.
  - Stablecoin caps: 2% for fiat-backed, 3% for DAI, 4% for non-fiat-backed.
  - Limitation they state: the cap may lag a genuine rate spike.
- **What went wrong (Mar 2026).** The CAPO `snapshotRatio` was rate-limited to 3% per 3 days, but `snapshotTimestamp` was not [R20] [Fact].
  - The computed cap (about 1.1939) fell below the live rate, an effective −2.85%.
  - About 10,938 wstETH was liquidated across 34 accounts. There was no bad debt.
  - Fixes: explicit off-chain boundary checks so a configuration cannot push the cap below the current rate plus expected growth, and consistent snapshot construction.
  - LlamaRisk recommended co-signing, pre-deployment failure-mode reviews and fork testing [R20] [Fact].
- **Exit.** Chaos Labs announced its exit from Aave on 6 Apr 2026. It cited "a fundamental disagreement over how risk should be managed" and liability concerns [R23] (secondary news, read).
- **Takeaway [Inference].**
  - Any automated threshold logic needs an invariant check against the live value before it publishes, for example "a computed bound must not cross the current market value".
  - Two parameters that must move together (ratio and timestamp) must be updated by one code path.

### LlamaRisk (Aave risk; replaced Chaos Labs)
- **April 2026 statement on the prior setup** [R19] [Fact]:
  - The prior setup was "a closed-source black box".
  - The Slope2 oracle showed "significant divergence ... during a utilization spike".
  - There were methodology gaps "that had not been disclosed".
- **Proposed engineering** [R19] [Fact / Company claim]:
  - a protocol-owned compute stack (Chainlink CRE);
  - a co-signing Risk Steward, so no update or shutdown happens without multiple parties;
  - an independent observation layer that tracks every parameter update;
  - on-chain registries for off-chain computation parameters;
  - alerting on oracle deviations, utilization spikes, liquidation cascades and parameter anomalies;
  - a 2/2 Safe in which Aave Labs reviews and LlamaRisk recommends;
  - parameter-change reports published on the forum.
- **Other work.** defi.money research models liquidation price impact from each pool's price-impact curve [R47-adjacent] (snippet only).
- **Takeaway [Inference].** "Open methodology plus an independent observer" is the stated industry fix. A read-only open-source tool is, by construction, that independent observer. Lead with this framing.

### Euler (oracle risk grading, Uniswap Oracle Attack Simulator; v1 era 2022)
- **Grading.** A–F. "Anything below B should probably be avoided" [R7] [Fact].
  - Inputs: pool TVL and slippage on $1M buy and sell orders, plus qualitative liquidity-shape flags ("uber-concentrated", "skewed").
  - They called it "merely an indicative tool" [R7] [Fact].
- **Per-asset oracle reports (forum)** [R9] [Fact]:
  - Each report covers three attack vectors: pump collateral, dump collateral, and dump the asset as a borrowed asset.
  - Each vector is simulated as a 1-block and a 2-block attack.
  - The required move is derived from the proposed collateral and borrow factors.
  - The text is inconsistent in places (61.2% vs 61.1%).
- **Simulator** [R8] [R10] [Fact]:
  - Binary-searches trades on Uniswap QuoterV2 until the target TWAP is reached. It stops when the search space is within 1% of the upper bound.
  - Inputs: window, blocks attacked, target. Trade sizes range from $100k to $10M.
  - Assumptions: spot is constant outside the attacked blocks; the attacker is arbitraged back immediately; the token can be sold elsewhere at the pre-manipulation price.
  - Limitations: WETH pairs only, "crude form".
  - A 1-block attack cannot move a 30-minute TWAP beyond roughly +100% / −50%.
  - The repo (`euler-oracle-tools`) was archived on 20 Apr 2026 [R10] [Fact].
- **Euler v2.** Curators choose oracles through an Oracle Router. An Oracles Dashboard shows the configuration of every oracle [search result, docs page returned empty; R51] (snippet only).
- **Takeaway [Inference].**
  - The per-reserve report format is worth copying: a fixed list of attack vectors × horizons, with the threshold derived from the reserve's factors.
  - The two open-source calculators from this era are now archived. Nobody maintains an open cost-to-manipulate tool for lending, so this gap is real.

### Steakhouse Financial (Morpho curator)
- **Listing gate.** Six risk vectors must pass before allocation: credit, counterparty, liquidity, oracle, smart contract, and liquidity trap [R24] [Company claim].
- **Two-person review.** At least two risk-team members QC the "asset and market configuration" before any listing [R24] [Company claim].
- **Automated config checks.** Its Market Factory checks flagged a market listed by another curator with a starting price of 0.97 against an expected 0.94 [R24] [Company claim].
- **Monitoring.** 24/7 price monitoring and liquidity-depth "monitoring and forecasting" [R24] [Company claim].
- **PT-reUSD response.** Steakhouse said its vault lenders were unaffected and that it temporarily pulled liquidity from the affected markets [search coverage of R34 era] (snippet only).
- **Takeaway [Inference].** "Expected vs configured" diffing of oracle parameters is cheap and catches real errors. Add a config-diff check to our pool scan: oracle address, `max_dev`, `max_age`, decimals, and base-like assets.

### Credora (RedStone Credora; Morpho market and vault ratings)
- **Rating basis.** Probability of Significant Loss (PSL): the probability of bad debt above 1% of principal [R26] [Fact].
- **Simulations.** "Loan Pair Simulations" give liquidation risk and "Liquidation Simulations" give loss [R26] [Fact].
- **Oracle Risk Modifier.** Adjusts PSL for "misaligned pricing, reliance on static or hardcoded prices, and unverified or opaque oracle vendors" [R26] [Fact].
- **Vault PSL.** The allocation-weighted average of market PSLs [R26] [Fact].
- **Refresh.** Weekly at launch, moving to daily [R26] [Fact].
- **Market Tier Adjustment.** Accounts for simultaneous liquidations across markets that share the same liquidity (snippet only).
- **Takeaway [Inference].** Two ideas to copy:
  - Hardcoded and static prices are an explicit risk modifier.
  - Liquidity shared by several markets must not be counted once per market. Several Blend pools can rely on the same SDEX book.

### Block Analitica (Sky/Maker, Spark)
- **Market Risk Score.** Position-level collateral drawdown simulation that includes on-chain liquidity and liquidation bonuses, scored 0–100 [R48] (snippet only; methodology pages returned 404).
- **Liquidity Risk Score.** Covers concentration, 30-day utilization, and share of DeFi stablecoin supply. It states that it does not cover oracle, admin, technical or legal risk [R48] (snippet only).
- **Not obtained.** The Maker "Capital at Risk" methodology is on Medium and returned 403.

### Risk DAO / B.Protocol
- **Bad-debt dashboard.** Open source, with separate backend and frontend repositories. It periodically scans positions and counts debt above collateral as bad debt (snippet only) [R47].
- **Risk Level Index.** Combines volatility, liquidation bonus, DEX liquidity at a slippage equal to the bonus, the debt cap, and a confidence factor (snippet only) [R47].
- **Core framing.** "How much can be liquidated with a specific slippage without creating bad debt" (snippet only) [R47].
- **Not obtained.** The B.Protocol "Data extrapolation framework" and the Risk DAO Medium posts returned 403. I could not verify the formulas.
- **Takeaway [Inference].** "Liquidity at slippage = liquidation bonus" is a clean, explainable depth metric. Report it per reserve alongside cost to manipulate.

### Morpho (permissionless markets, curators)
- **Problem statement.** Morpho's blog says risk management is "very centralized and opaque" and that consultants have little incentive to open-source models. It argues for open-source code and models [R25] [Fact].
- **Curator docs.** "No oracle is immune to price manipulation". Vault V2 caps are absolute and relative on risk identifiers such as collateral, oracle and protocol [R50] (snippet only).
- **Where risk sits.** "Morpho doesn't choose the oracles that price its markets". Curators "generally aren't liable for bad debt" [R34] [Fact].

### Hypernative / monitoring vendors
- **Practices** [R37] [Company claim]:
  - staleness thresholds set per feed, not as one blanket rule;
  - multi-source divergence checks against aggregators;
  - spread monitoring for paired assets;
  - pre-transaction simulation;
  - "No single layer is sufficient on its own".
- **False-positive figures.** The vendor claims under 0.001%, with no method stated (snippet only).
- **Academic context.** An LLM-based detector found 33% of oracle-manipulation bugs with an 87% false-positive rate (snippet only).
- **Forta.** I found no relevant primary material.

### Oracle and benchmark providers (venue selection)
- **CF Benchmarks on Mango** [R30] [Fact]:
  - Pyth's approach had "inadequate safeguards for the pricing of a market-traded asset", because last-trade prices are easy to move.
  - CF Benchmarks excludes an order book whose mid-price deviates from the mean of the others beyond a band: 25% for MNGO and 10% for BTC.
  - It computes indices from the consolidated order-book volume curve, not last trades.
  - It refuses to publish an index for MNGO because the token is "too illiquid to be investible".
- **Chainlink** [R38] [Fact]:
  - "Assets with high market risk, such as those with low liquidity, are the most vulnerable to market manipulation".
  - Developers own "data quality checks, circuit breakers, and appropriate contingency logic".
  - minAnswer and maxAnswer "are no longer used on most Data Feeds".
- **Takeaway [Inference].** Our venue model should include an "eligibility" stage before any cost computation. A venue below a depth or volume floor should be flagged as unpriceable, not averaged in.

### Exponential.fi, Xenophon, Gami, Re7, MEV Capital
- **Exponential.** A–F ratings across chain, protocol, asset and pool. Reported methodology versions (v0.8 added oracle metrics) and backtest claims came from a third party (snippet only) [R49].
- **Xenophon and Gami.** I found no primary methodology material.
- **Re7.**
  - After xUSD, Re7 set the market supply cap to 0 and removed it from the Euler Earn supply queue (snippet only) [R46].
  - Re7 says it found the Stream/Elixir borrower link on 27 Oct 2025 (snippet only) [R46].
- **MEV Capital.** About $700K of bad debt in a Morpho vault [R32] [Fact].
- **Gap.** I could not find any curator's published post-mortem describing what its tooling missed.

### Aave framework mechanics
- **Risk Steward bounds.** Each parameter has a `maxPercentChange` and a `minDelay`. For example, caps can change 100% relative per 3 days, and LTV/LT 0.5% absolute (Phase 3 draft; values differ by deployment) [R22] (snippet only).
- **Takeaway [Inference].** Any recommendation our tool emits, such as "reduce c_factor to X", should be bounded and sequenced. The tool should also show how many governance steps a fix needs.

---

## Section 2: Failure table

| Incident | Date | What the tooling or design missed | Rule that would catch it | Sources |
|---|---|---|---|---|
| **YieldBlox DAO pool (Blend V2, Stellar)** | 2026-02-22 | **Market:** USTRY collateral priced by Reflector from the SDEX USTRY/USDC book, with under $1/h volume, under 5 USTRY on the ask, about 1 maker, and 10+ min without trades. A 0.05 USTRY buy against a 107 USDC resting offer moved the price from about $1.06 to about $106.74.<br>**Oracle:** the adapter returned the latest price with no median. The poisoned value persisted across two updates, so the consecutive-update `max_dev` check passed.<br>**Loss:** borrowed 1,000,196 USDC + 61,249,278 XLM (about $10.8–10.97M); about 48M XLM was quarantined by validators.<br>**Audit scope:** the audit (Code4rena + Certora) excluded oracle integration and illiquid collateral.<br>BlockSec calls it a pool-operator configuration failure, not a core-contract bug. | RULE-02, 03, 04, 07, 12. A volume/maker floor plus a persistence-cost model would flag USTRY as nearly free to move. | [R1] [R2] [R3] [R4] [R5] Fact |
| **Venus THE market (BNB)** | 2026-03-15 | **Accumulation:** over 9 months the attacker built up 84% of the 14.5M THE supply cap.<br>**Cap bypass:** donations bypassed the cap, which was enforced only in `mintAllowed`. The exchange rate rose 3.81×. The vector was flagged in a 2023 Code4rena audit and never fixed.<br>**Oracle:** RedStone primary, Binance pivot. The BoundValidator rejected the price for about 37 min, then accepted it once multi-venue buying made the feeds converge.<br>**Outcome:** about $2.15M of bad debt. | RULE-08 (donation-inflated rate), RULE-14 (holder concentration vs cap), RULE-03 (multi-venue persistence). | [R27] Fact |
| **Aave CAPO wstETH** | 2026-03-10 | An automated risk oracle published a cap built from a desynced `snapshotRatio` and `snapshotTimestamp`, giving a −2.85% effective rate. About 10,938 wstETH was liquidated across 34 accounts, with no bad debt. There was no fork simulation or bound check before broadcast. | RULE-10 (fork/replay before publishing), RULE-08 (sanity check against the live rate), RULE-11. | [R20] [R21] Fact |
| **Moonwell cbETH (MIP-X43)** | 2026-02-15 | A composite feed used only cbETH/ETH and never multiplied by ETH/USD, so cbETH was priced at about $1.12 instead of about $2,200. Monitoring flagged it 4 min later. The fix needed a 5-day vote and timelock. 1,096.317 cbETH was seized, leaving about $1.78M of bad debt. | RULE-08 (unit/composition check against an independent price), RULE-15 (time-to-fix). | [R28] Fact |
| **Moonwell wrsETH** | 2025-11-04 | The oracle reported 1 wrsETH ≈ 1.65M ETH. It was exploited within 30 seconds, leaving about $3.7M of bad debt. Reported as a knock-on from the Balancer hack on a market-based wrsETH/ETH feed (snippet only for the cause). | RULE-14 (oracle vs independent reference), RULE-04 (thin-market source). | [R29] Fact; cause snippet only |
| **PT-reUSD on Morpho** | 2026-08-25 | An "oracle worked as designed" event.<br>**Oracle:** the minimum of a 900 s Pendle TWAP and a linear discount, with no lower bound and no deviation check. A freshness timestamp set to `block.timestamp` defeated the 24 h staleness check.<br>**Market:** LLTV 91.5%. The lending market was 7.5× the size of the oracle pool.<br>**Outcome:** about $320k of trading led to about $36.1M liquidated and about 945,796 units of liquidation bonus, with no bad debt. | RULE-01 (downside direction: cost vs liquidation bonus), RULE-07 (market/depth ratio), RULE-03. | [R34] [R35] [R36] Fact |
| **Stream xUSD / Elixir deUSD** | 2025-11 | **Cause:** an off-chain fund-manager loss (about $93M) followed by a depeg.<br>**Oracles:** on Euler/Plasma, $107M of xUSD sat behind an oracle "hardcoded at $1.27" while the market was around $0.26, and positions could not liquidate.<br>**Losses:** Silo about $15M of bad debt, Morpho (MEV Capital vault) about $700K.<br>**Curators:** curators lent into markets where Stream was the only borrower. | RULE-14 (hardcoded/static price detector, borrower concentration), RULE-12 (credit risk out of scope, stated loudly). | [R32] [R33] Fact; [R46] snippet |
| **Mango Markets (Solana)** | 2022-10-11 | The MNGO price was moved from $0.0382 to $0.91 on thin spot venues, and the unrealised profit was borrowed against, leaving about $115M of bad debt. Per CF Benchmarks, the oracle relied on last-trade prices with no exclusion of venues that deviate. | RULE-04, RULE-06 (venue eligibility, deviation exclusion), RULE-01. | [R30] [R31] Fact |
| **Inverse Finance** | 2022-04-02 | A Keep3r/SushiSwap TWAP fed by a single thin INV/WETH pool. About 500 ETH moved INV roughly 50× and about $15.6M was borrowed. A TWAP window/sampling bug was reported (snippet only; the primary post returned 404). | RULE-02 (window as actually implemented), RULE-06. | [R39] snippet only |
| **Cream Finance** | 2021-10-27 | The yUSD price was derived from vault pricePerShare. A direct token transfer roughly doubled it, and about $130M was lost (snippet only). | RULE-08 (donation/share-price path). | [R41] snippet only |
| **Venus LUNA** | 2022-05-12 | The Chainlink LUNA feed hit its floor and was suspended at $0.107 while the market was about $0.01. Large deposits were borrowed against (snippet only). | RULE-14 (oracle vs market divergence; detects "frozen" feeds). | [R40] snippet only |
| **Compound DAI** | 2020-11-26 | DAI printed at about $1.30 on Coinbase Pro, the oracle's source, and about $85–89M was liquidated. Reports say a Uniswap TWAP anchor limited the damage (snippet only). | RULE-06 (single-CEX-venue dependence), RULE-14. | [R42] snippet only |
| **Aave CRV** | 2022-11-22 | A short of about $40M of CRV against USDC collateral, left about $1.6–1.7M of bad debt. The position was large relative to exit liquidity. V2 had no borrow caps. | RULE-07 (position/market size vs depth). | [R18] Fact (bad debt figure); [R43] snippet |
| **KiloEx** | 2025-04-14 | A permissionless price-setting path ("anyone can change the price oracle") led to about $7.5M lost. Market depth was irrelevant (snippet only). | RULE-12 (enumerate who can write the oracle). | [R44] snippet only |
| **Loopscale (Solana)** | 2025-04-26 | In-program pricing of RateX PT tokens was manipulated, costing about $5.8M. An audit had reportedly warned about oracle validation (snippet only). | RULE-08 (model-priced collateral). | [R45] snippet only |

**Not covered.** I did not research the Euler March 2023 hack aftermath; it was a donation and liquidation logic bug, not oracle risk. I also did not research any separate Blend incident in August 2025. One search summary mentioned one, but the only dated source I opened (Bankless, 23 Feb 2026 [R4]) describes the February 2026 event. Treat the August 2025 mention as likely a summarisation error until verified.

**Pattern across the table [Inference].**
- About half of the losses were not "an attacker moved a deep market". They came from four other failure types:
  - a thin or dead market that should not have been an oracle source at all (YieldBlox, Mango, Inverse);
  - a derived price path (Cream, Venus THE, Loopscale, Moonwell cbETH, CAPO);
  - a price that would not move when it should (xUSD hardcoded, Venus LUNA floor);
  - permissions (KiloEx).
- A cost-to-manipulate engine alone would catch the first type. Pre-checks (eligibility, config diff, reference divergence, writer enumeration) catch the rest cheaply.

---

## Section 3: Cost-to-manipulate modelling practices and pitfalls

### 3.1 Define the target move from the reserve, not from a constant
- Euler's reports derive the required pump from the factors: 1/(CF × BF) − 1, so 0.6204 → +61.2% [R9] [Fact].
- They also compute separate downside targets: −10% to liquidate collateral and −31.6% for a borrowed-asset dump [R9] [Fact].
- **For Blend [Inference]:**
  - Upside break-even move = 1/(c_f × l_f) − 1.
  - Downside liquidation trigger = the smallest move that takes the most-levered position cluster below health factor 1. That needs the position distribution, which we can read at a ledger.
  - Extractable value is capped by:
    - the available (un-borrowed) liquidity of every borrowable reserve in the pool;
    - utilization caps;
    - collateral supply caps;
    - for the downside, the liquidation auction discount or bonus on liquidatable positions.

### 3.2 Pick the venue set the oracle actually reads, then find the cheapest path
- Reflector reportedly aggregates SDEX trades for the USTRY feed (Rekt and QuillAudits describe VWAP from SDEX trading [R2] [Fact as reported]). I could not open Reflector's own methodology documentation, so confirm the venue list and aggregation from Reflector's code before encoding it.
- With a "latest price" or single-source input, the cost is the cheapest venue in that source. With a median over k sources, the cost is the sum of the cheapest ⌈k/2⌉ sources [R11 for the median argument] [Inference for the sum].
- Do not count venues the oracle does not read. Their depth matters only through arbitrage back-flow (3.4).
- Shared liquidity: when two pools or reserves rely on the same book, the extractable value adds up but the cost does not [Inference; cf. Credora's cross-market liquidity adjustment, snippet only].

### 3.3 Price the move on the real curve
- **Order book (SDEX):** walk the offers. Include both sides, because placing a resting order at an absurd price can "set" the price if someone, possibly the attacker, fills a tiny amount (YieldBlox [R2] [Fact]).
- **Constant-product (classic AMM, Aquarius CP, Phoenix):** closed form. Report the fee, and report the trade size needed to reach k× the price.
- **Concentrated (Aquarius CL, Sushi CL):** walk the ticks. Thin or skewed ranges are cheap ("narrower liquidity is cheaper" [R11]; "uber-concentrated", "skewed" [R7] [Fact]).
- **Exhaustion cost** (buying out a side) is the hard ceiling [R11] [Fact].
- **TVL is a misleading proxy.** The attacker targets the smaller single-asset side [R11] [Fact].
- **Search method:** binary-search trade size against an exact quoter, with an explicit tolerance. Euler stops at 1% of the upper bound [R8] [Fact].

### 3.4 Arbitrage back-flow and persistence
- **Assumption choice.** Euler's simulator assumed immediate arbitrage, so cost = the loss to arbitrageurs. Chaos argued arbitrage cannot be relied on for thin tokens [R8] [R11] [Fact].
- **Two bounds [Inference]:**
  - *No-arbitrage bound:* cost = slippage paid, minus what the attacker can unwind.
  - *Arbitrage bound:* cost = slippage plus the value arbitrageurs extract over the persistence period P.
- **Persistence period P.** P is set by the oracle:
  - a TWAP or VWAP window;
  - "two consecutive updates" for a `max_dev` check [R3] [R5] [Fact];
  - the time until secondary feeds converge (Venus, about 37 min [R27] [Fact]).
- **Proposer control.** On Ethereum, the cost falls sharply when the attacker controls consecutive blocks, because they can back-run themselves. "Two block ... still prohibitively expensive on top pairs"; three or more blocks are feasible for large validators [R13] [Fact]. Multi-block MEV can make manipulation "orders of magnitude cheaper" [R14] (abstract only).
- **On Stellar [Inference; open question].** Ledger close is consensus-based (SCP), so the Ethereum proposer model does not carry over directly. What matters more is whether anyone arbitrages SDEX and AMM venues within the oracle's resolution. Measure it from history: distinct takers per hour, and cross-venue price-gap half-life.

### 3.5 TWAP/VWAP windows and update mechanics
- **Window length.** Longer windows raise cost roughly in proportion to the share of the window the attacker must hold. A time-weighted median needs about half the window [R11] [R13] [Fact].
- **Update truncation.** Capping how far each update can move (tick-change truncation) forces longer manipulations [R13] [Fact].
- **Freshness can lie.** In PT-reUSD, a wrapper set `updatedAt = block.timestamp`, so the staleness check could never fire [R35] [Fact]. Our tool should verify freshness from the source's own timestamps, not the adapter's [Inference].
- **VWAP with tiny volume.** In a window with under $1/h of volume, one trade of 0.05 tokens dominates [R2] [Fact]. Report the window volume and the trade size needed to reach X% of window volume at the target price [Inference].

### 3.6 CEX versus DEX sources
- **Single-venue dependence fails whether the venue is a CEX or a DEX.** Compound's Coinbase-sourced DAI print at $1.30 (snippet only [R42]); Mango's thin spot venues [R30] [R31] [Fact].
- **Benchmark practice** [R30] [Fact]:
  - exclude venues that deviate from the others beyond a band (10% for BTC, 25% for MNGO);
  - use consolidated order-book mid/volume curves;
  - refuse to price assets that are too illiquid.
- **Stellar [Inference].** If Reflector's CEX or FX feeds are used for some reserves, the cost to manipulate is off-chain and cannot be measured on-chain. Mark those reserves `CEX_SOURCE: not measured`. Do not silently treat them as safe.

### 3.7 How to state uncertainty (house style for [E] estimates)
- Precedents for stating uncertainty:
  - Euler: "merely an indicative tool" [R7] [Fact].
  - Chaos: figures are snapshots and the process is "fairly manual" [R11] [Fact].
  - Gauntlet: lists its excluded risks [R16] [R17] [Fact].
- **Proposed format [Inference].**
  - Every estimate carries: [E], ledger, timestamp, low/high bounds (no-arbitrage vs arbitrage), the venue list used, the venues excluded and why, and the assumption IDs.
  - Never print a single cost number without both bounds and the snapshot ledger.
- **Sensitivity [Inference].** Report how the verdict flips across:
  - ±50% venue depth;
  - persistence periods of 1, 2 and N oracle updates;
  - c_f and l_f at their current values and at proposed values.

### 3.8 Pitfalls observed
1. Treating "the oracle reported the market correctly" as safety. Both PT-reUSD and YieldBlox oracles "worked" [R2] [R36] [Fact].
2. Using deviation checks that compare only consecutive updates [R3] [R5] [Fact].
3. Counting TVL instead of single-sided, in-range depth [R11] [Fact].
4. Setting caps in absolute terms instead of relative to oracle-venue depth [R34] [Fact].
5. Assuming arbitrage exists in thin markets [R11] [Fact].
6. Leaving oracle risk out of the market-risk model altogether [R16] [Fact].
7. Trusting composite or derived feeds without unit checks [R28] [R20] [Fact].
8. Letting automated parameter changes publish without a fork or replay check [R20] [Fact].
9. Leaving tooling unmaintained. Euler's and Chaos Labs' open calculators are both archived [R10] [R12] [Fact].

---

## Section 4: Sources

All read or attempted on 2026-11-28. Status: **read** = opened and used; **snippet** = seen only in a search summary; **blocked** = opening failed.

- [R1] BlockSec, "YieldBlox DAO incident on Stellar: oracle misconfiguration enabled a $10M drain". https://blocksec.com/blog/yieldblox-dao-incident-on-stellar-oracle-misconfiguration-enabled-a-10m-drain (read)
- [R2] Rekt, "Yieldblox - Rekt". https://rekt.news/yieldblox-rekt (read. Its own figures do not fully reconcile: 153k USTRY deposited vs about 12.9k implied by $1.37M at $106.74.)
- [R3] Blockaid, "73% Quarantined: How Blockaid and Stellar Validators Contained a $10M Price Manipulation Attack". https://blockaid.io/blog/73-quarantined-how-blockaid-and-stellar-validators-contained-a-10m-price-manipulation-attack (read)
- [R4] Bankless, "Lending market Blend suffers $10M exploit" (23 Feb 2026). https://www.bankless.com/read/news/lending-market-blend-suffers-10m-exploit (read)
- [R5] blend-capital/oracle-aggregator README. https://github.com/blend-capital/oracle-aggregator (read. The README states the aggregator is not audited.)
- [R6] Blend docs, Pool creators: risk parameters. https://docs.blend.capital/pool-creators/adding-assets/risk-parameters (snippet; related pages: https://docs.blend.capital/pool-creators/selecting-an-oracle)
- [R7] Euler, "Oracle Risk Grading System": original https://medium.com/eulerfinance/eulers-oracle-risk-grading-system-93f47d68205c (blocked, 403). Read via the mirror https://chainguys.github.io/post/euler-de-yu-yan-ji-feng-xian-ping-fen-xi-tong-eulers-oracle-risk-grading-system
- [R8] Euler, "Uniswap Oracle Attack Simulator": original https://medium.com/eulerfinance/uniswap-oracle-attack-simulator-42d18adf65af (blocked, 403). Read via the mirror https://chainguys.github.io/post/uniswap-yu-yan-ji-gong-ji-mo-ni-qi-uniswap-oracle-attack-simulator
- [R9] Euler forum, "UNI Oracle Report" (3 Mar 2022). https://forum.euler.finance/t/uni-oracle-report/71 (read)
- [R10] euler-oracle-tools repo (archived 20 Apr 2026). https://github.com/euler-xyz/euler-oracle-tools (read)
- [R11] Chaos Labs, "Uniswap V3 TWAP market risk". https://chaoslabs.xyz/posts/chaos-labs-uniswap-v3-twap-market-risk (read; PDF: https://chaoslabs.xyz/resources/chaos_uniswap_v3_twap_oracle_manipulation.pdf, not opened)
- [R12] ChaosLabsInc/uniswap-v3-oracle-cli (archived 15 Sep 2025). https://github.com/ChaosLabsInc/uniswap-v3-oracle-cli (read)
- [R13] Uniswap Labs, "Uniswap v3 TWAP Oracles in Proof of Stake". https://blog.uniswap.org/uniswap-v3-oracles (read)
- [R14] Mackinga, Nadahalli, Wattenhofer, "TWAP Oracle Attacks: Easier Done than Said?", IACR ePrint 2022/445. https://eprint.iacr.org/2022/445 (snippet; abstract only)
- [R15] Gauntlet, "Market Risk Primer" (Aave forum, Jan 2021). https://governance.aave.com/t/gauntlet-market-risk-primer/2097 (read)
- [R16] Gauntlet, "Aave Market Risk Assessment" (30 Apr 2021). https://www.gauntlet.xyz/resources/aave-market-risk-assessment (read)
- [R17] Gauntlet dashboards FAQ. https://dashboards.gauntlet.xyz/faq (read)
- [R18] Gauntlet, "Blameless Post Mortem: Curve - Aug 8, 2023". https://governance.aave.com/t/blameless-post-mortem-curve-aug-8-2023/14386 (read)
- [R19] LlamaRisk, "Ensuring Continuity of Aave's Risk Management" (7–10 Apr 2026). https://governance.aave.com/t/llamarisk-ensuring-continuity-of-aaves-risk-management/24397 (read)
- [R20] Chaos Labs, "Post-Mortem: Exchange Rate Misalignment on wstETH Core and Prime Instances" (10 Mar 2026), plus LlamaRisk reply (16 Mar 2026). https://governance.aave.com/t/post-mortem-exchange-rate-misallignment-on-wsteth-core-and-prime-instances/24269 (read)
- [R21] Chaos Labs, "Correlated Asset Price Oracle Framework" (Feb–Mar 2024). https://governance.aave.com/t/chaos-labs-correlated-asset-price-oracle-framework/16605 (read)
- [R22] Aave, "[ARFC] Risk Steward Parameter Updates Phase 3". https://governance.aave.com/t/arfc-risk-steward-parameter-updates-phase-3/21135 (snippet)
- [R23] crypto.news, "Chaos Labs exits Aave after risk clash and legal fears". https://crypto.news/chaos-labs-exits-aave-after-risk-clash-and-legal-fears/ (read; secondary)
- [R24] Steakhouse Financial, Allocation process. https://www.steakhouse.financial/docs/risk-management/monitoring/allocation-process (read)
- [R25] Morpho, "It's time to talk about DeFi's risk management problems" (about Aug 2023). https://morpho.org/blog/its-time-to-talk-about-defis-risk-management-problems (read)
- [R26] RedStone Credora, "How to rate Morpho". https://docs.redstone.finance/docs/redstone-credora/how-to-rate-morpho/ (read)
- [R27] Venus, "THE Market Incident Post-Mortem" (17 Mar 2026). https://community.venus.io/t/the-market-incident-post-mortem/5712 (read)
- [R28] Moonwell, "MIP-X43 cbETH Oracle Incident Summary". https://forum.moonwell.fi/t/mip-x43-cbeth-oracle-incident-summary/2068 (read)
- [R29] Web3 Is Going Great, "Moonwell oracle malfunction" (4 Nov 2025). https://web3isgoinggreat.com/single/moonwell-oracle-malfunction (read; secondary)
- [R30] CF Benchmarks, "We need to talk about crypto oracles". https://www.cfbenchmarks.com/blog/we-need-to-talk-about-crypto-oracles (read)
- [R31] CertiK, "Mango Market Incident Analysis". https://www.certik.com/blog/mango-market (read; internal inconsistencies noted)
- [R32] Entropy Advisors, "Update: Stream Finance (XUSD) Situation and Impact Assessment" (7 Nov 2025). https://forum.arbitrum.foundation/t/update-stream-finance-xusd-situation-and-impact-assessment/30206 (read)
- [R33] CoinShares, "The xUSD collapse: leverage eating itself" (Nov 2025). https://coinshares.com/corp/insights/the-node/edito-07-11-25/ (read; single commentary source for the $1.27 hardcode)
- [R34] The Block Research, "Vaults and Oracle Risk: Who decides and Who pays for it" (1 Oct 2026). https://www.theblock.co/research/defi-protocols/vaults-oracle-risk-who-decides-who-pays-417418 (read)
- [R35] Anonymous HackMD analysis of the PT-reUSD Morpho liquidations (25 Aug 2026). https://hackmd.io/@kanveuler/BJe_n1ivGe (read; third-party, unofficial)
- [R36] Webacy, "Congratulations, your oracle works" (7 Sep 2026). https://www.webacy.com/blog/congratulations-your-oracle-works (read)
- [R37] Hypernative, "The price feed running your DeFi portfolio has never been independently verified" (28 May 2026). https://www.hypernative.io/blog/the-price-feed-running-your-defi-portfolio-has-never-been-independently-verified (read; vendor)
- [R38] Chainlink Data Feeds docs (llms-full export, developer responsibilities and API reference). https://docs.chain.link/data-feeds/llms-full.txt (read, first 100k characters). "Selecting Quality Data Feeds" (https://docs.chain.link/data-feeds/selecting-data-feeds) returned 404.
- [R39] Inverse Finance, "INV price manipulation incident". https://www.inverse.finance/blog/posts/en-US/inv-price-manipulation-incident (blocked, 404); RedStone, "Oracle Attacks #1 — Inverse Finance". https://blog.redstone.finance/2022/08/03/oracle-attacks-1-inverse-finance-15m-stolen/ (snippet)
- [R40] Venus, "Venus Protocol LUNA Incident Update 2". https://community.venus.io/t/venus-protocol-luna-incident-update-2/2654 (snippet)
- [R41] C.R.E.A.M. Finance, "Post Mortem: Flash Loan Exploit Oct 27". https://medium.com/cream-finance/post-mortem-exploit-oct-27-507b12bb6f8e (snippet)
- [R42] The Block, "DAI price increase led to a massive $88 million worth of liquidations at Compound". https://www.theblock.co/news/defi/2020-11-26-dai-compound-dydx-liquidations-defi-85850 (snippet)
- [R43] Aave, "[ARC] Repay excess debt in CRV market for Aave V2 ETH". https://governance.aave.com/t/arc-repay-excess-debt-in-crv-market-for-aave-v2-eth/10779 (snippet)
- [R44] KiloEx, "Security incident root cause analysis post-mortem" (21 Apr 2025). https://medium.com/@KiloEx/kiloex-security-incident-root-cause-analysis-post-mortem-3d899caac08c (snippet); Cointelegraph coverage https://cointelegraph.com/news/kiloex-exploited-attacker-used-price-oracle-7-5-million (snippet)
- [R45] Blockworks, "Loopscale loses $5.8M in oracle attack". https://blockworks.co/news/loopscale-loss-oracle-attack (snippet)
- [R46] MPost, "Re7 Labs reports impact from stablecoin protocol failures". https://mpost.io/re7-labs-reports-impact-from-stablecoin-protocol-failures-total-losses-exceed-27m/ (snippet)
- [R47] Risk DAO, "Introducing the bad debt dashboard" https://medium.com/risk-dao/introducing-the-bad-debt-dashboard-c855cc1f2163 and "Announcing The Risk Level Index" https://medium.com/risk-dao/announcing-the-risk-level-index-ca5dcef95303 (snippets; Medium returned 403 on other Risk DAO and B.Protocol posts)
- [R48] Block Analitica docs, Liquidity Risk Score / Market Risk Score. https://docs.blockanalitica.com/start-learning/methodology/liquidity-risk-score (snippet; the market-risk-score and sphere methodology URLs returned 404)
- [R49] Exponential.fi whitepaper / risk rating. https://exponential.fi/whitepaper , https://exponential.fi/learn/risk-rating (snippet)
- [R50] Morpho docs, Security considerations for vault curators. https://docs.morpho.org/curate/concepts/security-considerations/ (snippet)
- [R51] Euler docs, Price oracles. https://docs.euler.finance/concepts/core/price-oracles (fetched; empty body)
- [R52] The Defiant, "Compound resumes withdrawals from USDC/USDS markets after Gauntlet proposal" (Nov 2025). https://thedefiant.io/compound-resumes-withdrawals-from-usdc-usds-markets-after-gauntlet-proposal (snippet; Gauntlet recommended an emergency withdrawal pause over deUSD/sdeUSD collateral)

**Could not open:**
- Gauntlet "Model Methodology" (Medium, 403).
- Euler Medium originals (403; mirrors used).
- B.Protocol "Data extrapolation framework" (Medium, 403).
- Block Analitica Maker "Capital at Risk" (Medium, not attempted after other Medium 403s).
- Blockworks "Gauntlet discontinues work at Aave" (403).
- Inverse post-mortem (404).
- Chainlink "Selecting Quality Data Feeds" (404).
- Halborn Moonwell explainer (no body).
- QuillAudits YieldBlox (no body).
- Reflector's own methodology documentation (not found).

I found no official Script3/Blend post-mortem for YieldBlox. Claims attributed to Script3 come via Rekt [R2].
