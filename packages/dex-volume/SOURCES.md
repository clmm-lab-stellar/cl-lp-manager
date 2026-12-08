# Sources: defillama-adapters

Trust tags: [P] primary, [S] secondary, [V] verified by running code here, [I] inference, [U] unverified. Dates are access dates (2026-11-03 unless stated).

## Discovery notes

- `../../../zero-to-one-discovery/research_notes/Stellar aggregator devtools infra ideas/data_aggregators.md`, candidate **C1** (DefiLlama gap-filler): only Aquarius, Soroswap, Scopuly and Defa report Stellar DEX volume; Stellar DEX, Sushi Stellar, Stellar AMM and Phoenix have TVL listings without volume. Re-verified: `api.llama.fi/overview/dexs/stellar` lists Allbridge Classic, LumenSwap, Scopuly, Soroswap AMM, Aquarius Stellar, Defa; protocols API shows `stellar-dex` $14.5M, `sushi-stellar` $15.6M, `stellar-amm` $8.3M, `phoenix-defi-hub` $47k TVL [P, 2026-11-03 ~21:10 UTC].
- the kit's `docs/SESSION_BUILD_2026-11-03.md` rules 1-9 (outside this repository).

## Upstream (read only, via GitHub API)

| Id | Source | Used for |
|---|---|---|
| S1 | `DefiLlama/dimension-adapters` @ `c0bbb1a8` : `AGENTS.md`, `dexs/AGENTS.md`, `adapters/types.ts`, `helpers/{chains.ts,coreAssets.json,prices.ts,getBlock.ts}`, `dexs/{soroswap,Scopuly,stellarx,aqua-network,defa}/index.ts`, `aggregators/{soroswap-aggregator,lumagg}/index.ts`, `fees/stellar/index.ts`, `active-users/stellar.ts`, `skills/adapter-author/references/validation.md`, `pull_request_template.md`, `factory/deadAdapters.json` [P] | SPEC §1, drafts |
| S2 | `DefiLlama/DefiLlama-Adapters` @ `16f1fe4a` : `projects/{stellar-dex,stellar-amm,sushi-stellar,phoenix-hub,stellarx}/index.js`; PR #18952 diff (closed unmerged; Phoenix pool list + factory reference) [P] | Factory addresses, TVL methods |
| S3 | GitHub search (issues/PRs, code, repositories) outputs in `prior-art-raw/` [P] | PRIOR-ART.md |

## Protocol facts

| Id | Fact | Source | Tag |
|---|---|---|---|
| S4 | Sushi V3 Stellar factory `CD3KRKGDRVWPXVB3VXLUMQKMX6XZ6Q2H334IVZD4XXNAMKSRVQL5GLYF`, position manager, quoter | `sushi-labs/sushi` `src/stellar/config/simple-constants.ts` (MIT, pushed 2026-10-29) | [P] |
| S5 | Sushi factory events: 66 `pool_created`, 57 `pool_upgraded`, 3 `pool_migrated` (in-place, same pool ids), 2 `wasm_approved`, 1 `set_protocol_fee` (0→4 on 2026-04-02); first pool 2026-03-03T20:51:59Z | Stellar Expert `/contract/CD3K…/events` | [V] |
| S6 | Sushi swap event: topic `[Symbol("swap")]`, body `{amount0, amount1, liquidity, recipient, sender, sqrt_price_x96, tick}`, signed amounts | decoded live pool events (pool `CCR2CH4G…H2MQ`, XLM/USDC) | [V] |
| S7 | Phoenix factory `CB4SVAWJA6TSRNOJZ7W2AWFW46D5VR4ZMFZKDIKXEINZCZEGZCJZCKMI`; 14 `("create","liquidity_pool")` events, first 2024-05-07 | `Phoenix-Protocol-Group/phoenix-contracts` `scripts/upgrade_mainnet.sh` (GPL-3.0; facts only) + Stellar Expert factory events | [P]+[V] |
| S8 | Phoenix swap emits String-topic events `("swap", sender|sell_token|offer_amount|actual received amount|buy_token|return_amount|spread_amount|referral_fee_amount)` | `contracts/pool/src/contract.rs` lines ~1172-1181 + decoded mainnet events (pool `CBHCRSVX…BIZX`) | [P]+[V] |
| S9 | StellarBroker: router contract (`stellar-broker/router-contract`, MIT, audited by Runtime Verification 2025-04-28) has no `events().publish`; mainnet address not in client/README; `api.stellar.broker` root returns `{"status":"active",…}`, `/stats`, `/api/stats`, `/statistics`, `/volume`, `/v1/stats` → 404; stellar.broker home page shows no stats | GitHub API reads + HTTP probes | [P]/[V] |
| S10 | Upstream `coreAssets.json` stellar SAC ids equal SAC ids derived from native, Circle USDC (`GA5ZSEJY…KZVN`), Circle EURC (`GDHU6WRG…NPP2`) | `@stellar/stellar-sdk` 17.4.0 `Asset.contractId(Networks.PUBLIC)` | [V] |
| S11 | Circle's USDC issuer `GA5ZSEJY…KZVN` was `base_account` of 1:1 USDC trades worth $3.26M in 2026-11-02 12:00-13:00 UTC (pair USDC / `USDCAllow` issued by `GDIE…`) | Horizon trades, fixture `hour-2026-11-02T12` | [V]; what `USDCAllow` is: [U] |

## Data endpoints

| Endpoint | Role | Notes |
|---|---|---|
| `https://horizon.stellar.org` `/trades`, `/ledgers/{seq}`, `/trade_aggregations` | SDEX/AMM trades, time→ledger, XLM/EURC prices | Horizon 30.0.0; rolling history (oldest ledger 58983841, closed 2025-09-18T10:47:27Z, older → 410) [V] |
| `https://mainnet.sorobanrpc.com` `getEvents`, `getHealth` | Soroban swap events | Retention 120,960 ledgers (~7 days); max 5 filters × 5 contract ids per call ("maximum 5 contract IDs per filter") [V]. Same retention on `soroban-rpc.mainnet.stellar.gateway.fm` and `rpc.lightsail.network` |
| `https://api.stellar.expert/explorer/public` `/contract/{id}/events`, `/market/XLM/USDC-…`, `/ledger/ledger-stats` | Factory event history; independent cross-check | Free, no key on 2026-11-03. **2026-11-08 ~05:40 UTC: `/contract/{id}/events` answered `402 {"error":"Payment Required. Payment required"}`** [V: `.cache/capture-2026-11-08.log`]; not paid, not worked around. Pool discovery now uses `fixtures/pool-registry/` + RPC (DLA-019). `/market/…` not re-probed. `asset/USDC-…/stats-history` returned identical `trades: 13` rows for the last days (stale) [V], so not used |
| Dune `stellar.history_trades`, `stellar.history_contract_events` | Upstream draft sources | Column lists from docs.dune.com [S]; Hubble `trade_type` 1 = order book, 2 = liquidity pool (developers.stellar.org Hubble data dictionary) [P]. Not run [U] |
| `https://api.llama.fi/protocols`, `/overview/dexs/stellar` | Listing state | [P] |

## Blocked or not used

- Stellar Expert contract events since 2026-11-08 (HTTP 402, see above). A refreshed full-history pool list needs another source (DLA-025).

- Dune, Allium, Hubble/BigQuery: need accounts; agents may not sign up.
- Stellar Expert paid endpoints (asset candles): not used.
