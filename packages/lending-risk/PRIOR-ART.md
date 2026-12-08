# Prior-art search — lending-risk-lab (LRL-001)

Protocol: `../zero-to-one-discovery/notes/VERIFY_PROTOCOL.md` step B (≥4 GitHub query formulations, npm,
crates, local registers, web, Blend governance / Script3, Oracle Shield scope). Searched **2026-11-03**.
Idea: master-table **F6** / defi notes **C7** / cross-chain **N6** — a read-only per-pool oracle-risk
scanner for Stellar lending pools, motivated by the 2026-02-22 YieldBlox drain.

**Verdict: Class 3 (partial overlap), narrowed scope. BUILD.** No one publishes a per-pool, per-reserve
manipulability scan across every mainnet Blend pool that joins the pool's oracle configuration to the
SDEX depth behind each feed and the value borrowable against it. The nearest tools each do one half.
No "first/novel" claim is made (gate G-NOVELTY).

## A. Pain re-verified (primary)

- YieldBlox/Blend drain 2026-02-22, ~$10.2–10.97M: Reflector VWAP on a thin USTRY market pushed ~100×;
  the adapter returned the latest price with no median/deviation flag — Rekt, BlockSec, Halborn,
  Blockaid (`../zero-to-one-discovery/notes/verify_round2_P083.md`) [S]; on-chain trace reproduced in
  DK27ss/YieldBlox-10M-PoC and Keel evidence (below) [P].
- blend-capital/oracle-aggregator: one source per asset (`oracle_index`), `max_dev` on consecutive
  updates, no cross-source median; verified on-chain this session — the YieldBlox aggregator
  `CD74A3C5…` exposes `oracles()` (1 source), `asset_configs()` (USTRY `max_dev` armed but XLM/AQUA
  `max_dev=0`), `max_age=900`, and takes no median [P, this session].
- Pain is CURRENT: the same aggregator family prices every live Blend pool; our live scan shows every
  reserve carries `NO_CROSS_SOURCE_MEDIAN` and `SINGLE_SOURCE` today [P, this session].

## B. Prior-art hunt (every query, with counts)

### GitHub repository search (`gh api search/repositories`, 21 formulations)
`blend oracle risk` (2), `soroban oracle manipulation` (0), `stellar lending risk` (5),
`blend pool scanner` (0), `reflector oracle manipulation` (1), `stellar oracle risk` (9),
`blend risk dashboard` (12, mostly unrelated ML), `soroban lending risk analysis` (0),
`stellar defi risk monitor` (0), `oracle manipulability` (67, non-Stellar), `yieldblox` (10),
`blend capital risk` (8), `blend pools analytics` (0), `soroban oracle` (116), `reflector oracle` (24),
`stellar price manipulation` (0), `blend liquidation risk` (0), `twap manipulation cost` (0),
`sep-40 oracle` (3), `risk curator stellar` (0), `created:>2026-01-01 blend stellar` (43).

### GitHub code search (4 formulations)
`get_reserve oracle_index manipulation` (3), `blend pool oracle "cost to manipulate"` (2),
`reflector "order book" depth blend` (132), `"blend" "getPoolReserves" oracle depth` (0).

### npm / crates
npm `blend oracle risk`, `stellar lending risk`, `soroban oracle`, `blend capital`, `reflector oracle`,
`oracle manipulation` — only `@blend-capital/blend-sdk`, `@keel-official/mcp`, `safe-oracle` relevant.
crates: `safe-oracle` (Sahveli01) published.

### Local registers (`../zero-to-one-discovery`)
`notes/github_register_D4.md` (Stenion row), `notes/registry_register_D5.md` (Keel, safe-oracle rows),
`notes/scf_register_tooling_infra_D1.md` + `data/scf/corpus/recQ4g4OKMNXnHQX4.md` (Oracle Shield SCF#43),
`data/scf/corpus/` (OctoPos, Gauntlet mentions), `notes/meetings_mining_C.md` (OctoPos/Hypernative).

### Web / Blend governance / Script3 / Oracle Shield
Chaos Labs & Gauntlet: no Stellar engagement found (Aave/Venus only). Script3 Medium feed ends 2023; its
position (via press) is "pool-operator config issue, not a core flaw"; no public per-pool risk model.
Blend governance: `blend-contracts-v2` discussions #55–#64 are v3/backstop proposals, none a risk
scanner. Hypernative monitors Stellar (closed, per-client; a user-configured pool-utilization example on
stellar.org, not a per-pool oracle-manipulability product). Oracle Shield (SCF#43, $120k): an on-chain
health **contract** + off-chain readiness score **per asset pair**, not a per-pool scan of deployed
pools.

## C. Closest projects and why each does not cover this slice

| Project | What it does | Why not the same |
|---|---|---|
| **stenion-lab/stenion** (16★, live, MIT) | Continuous per-**market** `safetyScore`; `oracleSafety` = price freshness AND whether a deviation bound exists, read from chain; covers Blend Fixed/YieldBlox/Etherfuse + Kinetic + Aquarius | Grades whether a bound *exists*, **explicitly does not** measure how cheap the underlying market is to move — SDEX depth is a *rejected* v1 candidate, deferred in its ROADMAP as "market-depth-aware oracle scoring". It is a scoring dashboard over a fixed market list, not a depth-join scan across all pools. **Direct overlap on the oracle-config half; disjoint on the depth half.** |
| **Keel-Official/keel-backend** (Go, active) | SDEX+AMM **liquidity depth** and **manipulation-cost** per asset vs USDC; a Blend Feb-2026 backtest report | Per-**asset** liquidity engine, not per-pool: it does not enumerate Blend pools, read their reserve configs, or join depth to borrowable value. Its own scope excludes "real-time oracle anomaly detection". **Overlap on the depth half; disjoint on the pool/config join.** The strongest adjacent effort. |
| **Sahveli01/safe-oracle** (crates.io v0.4, Apache-2.0) | On-chain SEP-40 guard library: deviation/staleness/cross-source + opt-in liquidity layer; replays YieldBlox | An on-chain *defensive wrapper* a protocol integrates, plus an off-chain `oracle-watch` that signs liquidity snapshots. Not a scanner of existing pools. Complementary (it is the "guarded adapter" follow-on, already built by someone else). |
| **sunzu-lab/stellar-oracle-shield** (SCF#43, Apache-2.0, testnet) | On-chain health contract (healthy/degraded/unsafe) + readiness score per asset pair from SDEX + reference venues | Per-asset-pair health signal + on-chain contract, not a per-pool scan of deployed Blend pools and their reserve configs. Complementary. |
| **seekdaseek/sounding** (MIT) | Live "how much can I sell asset X and at what cost" across 4 venues | Exit-liquidity oracle for traders, not lending-pool oracle risk. Adjacent. |
| **DK27ss/YieldBlox-10M-PoC**, **saariuslystoned/blnd-huntr** | Forensic write-ups of the one incident | Post-mortems of a single event, not a scanner. Used as backtest sources. |
| **PBillingsby/blend-risk-dashboard** | A simulated-crash health-factor demo (Next.js, mock data) | Not on-chain, mock vaults; a UI toy. |

## D. The 8 adversarial answers

1. **Strongest reason it might not be novel.** Stenion already scores Blend oracle config on-chain and
   Keel already measures SDEX manipulation-cost — between them the two halves exist.
2. **Closest existing product.** Stenion (oracle-config half) and Keel (depth half); neither joins them
   per pool/reserve across all pools.
3. **Evidence someone attempted it.** Stenion's ROADMAP lists "market-depth-aware oracle scoring" as a
   *wanted-but-not-shipped* v2 candidate and Keel ran a Blend backtest — both circled this join and
   neither shipped it.
4. **Could a protocol feature eliminate the need.** No. Blend delegates oracle choice to pool creators
   (by design, isolation); SEP-40 has no median requirement. The gap is structural.
5. **Could an existing product solve it with a small integration.** Keel + a Blend pool enumerator would
   get close; Stenion + a depth anchor would get close. Neither exists today; this project is that join.
6. **Published design/PoC for the same objective.** No per-pool manipulability scan found; only the
   per-asset (Keel) and per-market-score (Stenion) halves and incident post-mortems.
7. **Renamed version of an existing project.** No — it is not Stenion (scoring dashboard), not Keel
   (per-asset depth engine), not safe-oracle/Oracle Shield (on-chain guards).
8. **Search most likely to disprove novelty, run.** Stenion's methodology/index.md §2 and ROADMAP
   (read this session) — confirms depth-join is explicitly *deferred*, not shipped. Keel's PRD §8 — SDEX
   depth is per-asset and oracle-pool join is out of scope. Both read; neither closes this slice.

### Verdict
**Class 3, confidence medium.** Scope narrowed to the un-built join: per-pool × per-reserve, oracle
config ⋈ depth behind the feed ⋈ borrowable value, across every mainnet Blend pool, reproducible and
with a historical backtest. Absorb risk: Stenion adds a depth anchor, or Keel adds pool enumeration —
both plausible, so the differentiator is the complete join + backtest shipped as a public artifact.
Not stopped (rule 1): no one publishes per-pool oracle-manipulability analysis for Stellar.
