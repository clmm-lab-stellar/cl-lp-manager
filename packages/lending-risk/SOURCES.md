# SOURCES — lending-risk-lab

Trust tags: [P] primary read this session · [S] secondary/press · [V] vendor · [I] inference ·
[E] estimate · [U] unverified. Dated 2026-11-03 unless noted.

## Discovery notes (this programme)

- `../zero-to-one-discovery/reports/Stellar aggregator devtools infra ideas.md` — master-table **F6**
  (lending risk lab), rows 50/57/63/119/189. [programme]
- `../zero-to-one-discovery/research_notes/Stellar aggregator devtools infra ideas/defi_aggregators.md` —
  **C7** (oracle scanner + guarded adapter), Q1 TVL table, YieldBlox incident line. [programme]
- `../zero-to-one-discovery/research_notes/Stellar aggregator devtools infra ideas/crosschain_gap_and_demand.md` —
  **N6** (Gauntlet/Chaos-class risk simulator), demand signals C30/C31/C48. [programme]
- `../zero-to-one-discovery/notes/flash_loans_screen.md` — pool enumeration from both factories, pool
  statuses, Fixed/YieldBlox addresses, Blend v2 flash-loan + oracle facts. [programme]
- `../zero-to-one-discovery/notes/verify_round2_P083.md` — YieldBlox exploit primary links
  (Blockaid/BlockSec), `max_dev=10` consecutive-window defeat quote. [programme]
- `../zero-to-one-discovery/notes/VERIFY_PROTOCOL.md` — step B procedure followed in PRIOR-ART.md. [programme]

## On-chain, read this session [P]

- Blend factories (mainnet): v1 `CCZD6ESMOGMPWH2KRO4O7RGTAPGTUPFWFQBELQSS7ZUK63V3TZWETGAG`,
  v2 `CDSYOAVXFY7SM5S64IZPPPYB4GVGGLMQVFREPSQQEZVIWXX5R23G4QSU`,
  v2.1 `CACUXRNBUFV7BFPKUDLVJFQI6H7EHHNSJPOFJSCWJCYUUYMORM6C63AL`. 30 pools enumerated from `deploy` events.
- YieldBlox V2 pool `CCCCIQSDILITHMM7PBSLVDT5MISSY7R26MNZXCX4H7J5JQ5FPIYOGYFS`: `get_config` → oracle
  `CD74A3C5…`, status 3 (on_ice); 8 reserves; USTRY `CBLV4ATS…` now `c_factor=0` (remediated).
- Oracle aggregator `CD74A3C5…`: `base`=Stellar(USDC), `decimals`=7, `max_age`=900, `oracles`=1 source
  (Reflector `CALI2BYU…`, resolution 300, decimals 14), `asset_configs` USTRY `max_dev`=10, XLM/AQUA
  `max_dev`=0; no cross-source median. Fixed/v2.1 oracle `CCVTVW2C…` `base`=Other("USD").
- Reflector `CALI2BYU…`: `version`=7, `base`=Stellar(USDC), `decimals`=14, `resolution`=300.
- SAC `name()`: XLM→"native", USDC `CCW67TSZ…`→"USDC:GA5ZSEJY…", USTRY `CBLV4ATS…`→"USTRY:GCRYUGD5…".
- Horizon `/order_book` shape confirmed (asks amount in base). Horizon 30.0.0, elder ledger 58,982,401.
- Blend mainnet contracts/hashes: `blend-capital/blend-utils` `mainnet.contracts.json`,
  `blend-capital/docs-v2` `mainnet-deployments.md`. [P]

## Prior-art repos (read this session) [P]

- stenion-lab/stenion (16★, MIT) — methodology/lending.md §2, ROADMAP (depth-aware scoring deferred).
- Keel-Official/keel-backend (Go) — docs/report/blend-february-2026.md, pool-coverage.md, Keel_PRD.md §8,
  docs/evidences/2026-08-25-oracle-and-pool-config.md, 2026-08-31-ustry-reserve-config-history.md.
- Sahveli01/soroban-oracle-safety (crates.io `safe-oracle` v0.4, Apache-2.0) — README/architecture.
- sunzu-lab/stellar-oracle-shield (SCF#43, Apache-2.0, testnet) — README; SCF corpus `recQ4g4OKMNXnHQX4`.
- DK27ss/YieldBlox-10M-PoC, saariuslystoned/blnd-huntr, PBillingsby/blend-risk-dashboard, seekdaseek/sounding.
- Templar-Protocol/precept (Blend fork) — docs/official-markets.md (no official mainnet market yet),
  lending-economics.md (proxy oracle low-middle median). Templar-Protocol/blend-liquidator README.
- reflector-network/reflector-stellar-connector v4.3.0 — README + src: price = Σbase/Σquote over SDEX
  trades + AMM reserves (Aqua/Sushi/classic), volume-weighted per 1-min period; no outlier filter beyond
  a min-volume floor. [P]

## External sources [S] unless noted

- Rekt (rekt.news/yieldblox-rekt), BlockSec, Halborn, Blockaid — YieldBlox incident, loss $10.2–10.97M,
  "returned latest price, no median", USTRY ~$1.06→~$106.74 (~100×), <5 USTRY ask depth. [S]
- DefiLlama `/protocols`, `/protocol/templar-protocol` — Stellar lending protocols and TVL. [P API]
- Script3 Medium feed (ends 2023); position via press: "pool-operator config issue". [S]

## Toolchain [P]

Node 24.18.0 (engines ≥22.18), pnpm 10.22.0, TypeScript ^7.0.2 (strict), `@stellar/stellar-sdk` 17.4.0
(XDR decoded as plain objects; durability via `fromName`). Public RPC: mainnet.sorobanrpc.com + two
fallbacks. Note: Node fetch needs `setDefaultAutoSelectFamilyAttemptTimeout` raised on this network.

## Added 2026-11-08 (MVP session)

- **stellar.expert events API** `api.stellar.expert/explorer/public/contract/{factory}/events` answered
  **HTTP 402 (payment required)** on 2026-11-08 [V]. Not bypassed; no sign-up (G-OUTREACH). Default
  discovery moved on-chain (SPEC §2), full enumeration is LRL-023.
- Blend backstops, read on-chain 2026-11-08 [P]: v1 `CAO3AGAM…JAL3` (persistent `RZ`: 5 pools), v2
  `CAQQR5SW…3IM7` (`reward_zone()` empty), v2.1 `CCS4AZ5O…OQMJ` (`reward_zone()`: Fixed v2.1). Each
  factory's instance `PoolMeta.backstop` names its backstop.
- blend-capital/blend-utils `mainnet.contracts.json` (raw.githubusercontent.com, read 2026-11-08) [P]:
  named pools Fixed, YieldBlox (v1), FixedV2, YieldBloxV2; backstop ids above.
- Aquarius public API `amm-api.aqua.network/pools/?size=100&page=N` (OpenAPI at `/api/schema/`), read
  2026-11-08 [P API]: 377 pools (278 constant_product, 50 stable, 49 concentrated). Used for discovery
  only; its `reserves`/`liquidity_usd` scales were not relied on.
- Aquarius pool contracts (e.g. USTRY/USDC `CCX2TYR4…2MIA`) [P, simulation 2026-11-08]: `get_tokens`,
  `get_reserves` (7-decimal units), `get_fee_fraction` (bps: 30 = 0.30%), `pool_type`, `estimate_swap(in, out,
  amount)`. Constant-product quote is fee-on-input Uniswap-V2 form (matched to 0.38 stroop).
- Horizon `/liquidity_pools?reserves=A,B` [P]: `fee_bp`, `type`, `reserves[].{asset, amount}`.
- Blend pool status semantics (on ice blocks new borrows; frozen blocks borrows and supply) [S: Blend
  docs], used only for the `borrowingEnabled` display field, not by the flag rule.
