# ARCHITECTURE — lending-risk-lab

## Data flow

```
factories ──discover.ts──► pool ids   (default: PoolMeta.backstop → reward zone ∪ published pools)
                              │
     ┌────────────────────────┤  for each pool
     ▼                        ▼
  rpc.ts (Soroban read)    blend.ts (normalise reserves)
     │  simulate get_*         │
     │  getLedgerEntries       ▼
     │  wasm spec (functions)  PoolSnapshot {reserves, oracle, status}
     ▼                        │
  oracle.ts ◄─────────────────┘   resolve + classify the oracle contract
     │   base/decimals/max_age/resolution/sources/per-asset max_dev
     ▼
  assets.ts  (SAC name() → classic asset)   quote asset = oracle base (or canonical USDC)
     │
     ▼
  liquidity.ts  (Horizon order book → referencePrice, SDEX cost-to-move)
     │  + amm.ts  (classic pools via Horizon; Aquarius pools: API list → on-chain get_reserves)
     │            per-venue cost to the target, summed (modelled venues only)
     │
     ▼
  model.ts::classify  (flags + manipulable + ratio)   ◄── the ONE flag rule
     │
     ▼
  scan.ts  ►  Report  ►  report.ts (Markdown)  +  report.json (schema)
     │
     ▼
  scripts/demo-data.ts (replay only) ► web/src/data/demo.json ► web/ (Vite + React dashboard)
```

All network I/O is funnelled through `http.ts::Fetcher`, which does rate-limiting, retries,
record/replay, and refuses non-read RPC methods. Nothing else calls `fetch`.

## Modules

| File | Responsibility | Pure? |
|---|---|---|
| `http.ts` | `Fetcher`: GET + read-only JSON-RPC, host rate-limit, retries, record/replay, fixture keying | no (I/O), but deterministic in replay |
| `rpc.ts` | `SorobanReader`: contract calls by simulation, `getLedgerEntries`, instance/persistent reads, wasm function list | no |
| `discover.ts` | `discoverViaBackstops` (default, on-chain) and factory `deploy` events (stellar.expert, HTTP 402 since 2026-11-08) | no |
| `blend.ts` | read + normalise a pool (v1 storage / v2 getters) into `PoolSnapshot` | `normaliseReserve` pure |
| `oracle.ts` | classify + read the oracle contract into `OracleResolution`; `deviationArmed` | `deviationArmed` pure |
| `assets.ts` | SAC → classic asset via `name()`; Horizon query params | `horizonAssetParams` pure |
| `liquidity.ts` | order-book depth + `costToMoveUp` / `askDepthUpTo`; `measureDepth` combines venues | cost/depth fns pure |
| `amm.ts` | `cpCostToMoveUp`, `cpSwapOut`, `combineVenues` (pure); classic-pool and Aquarius venue readers; `AquariusIndex` (pool list loaded once per scan) | maths pure |
| `model.ts` | `classify`: the manipulability flag rule — the single source of truth | **pure** |
| `scan.ts` | orchestrate discovery → read → assess → `Report` | no |
| `report.ts` | render a `Report` to Markdown | **pure** |
| `cli.ts` | arg parse, wire modes, write files | no |
| `types.ts` | shared shapes; mirrors `schemas/report.schema.json` | — |
| `scripts/capture.ts` | record a fleet fixture set, one pool per scan, provenance file | no |
| `scripts/amm-validation.ts` | record/replay the Aquarius `estimate_swap` cross-check | no |
| `scripts/demo-data.ts` | replay fixtures + backtest → `web/src/data/demo.json`, `out/report.*` | replay only |
| `web/` | static dashboard; imports report types from `src/types.ts`, data from `demo.json` | UI |

## Key decisions

1. **`model.ts::classify` is pure and shared by the live scanner and the backtest.** The rule that flags
   a reserve lives in exactly one place, so the historical backtest exercises the same code the live
   scan runs — not a re-implementation. See `test/backtest.test.ts`.
2. **Record/replay over mocking.** Fixtures are real captured answers keyed by request content, so the
   whole pipeline (XDR decode included) runs offline and deterministically in tests and CI. No hand-written
   mock of Soroban/Horizon shapes that could drift from reality.
3. **Cost stated as a lower bound; AMM venues added in LRL-015.** (Original decision kept for context.) The live Reflector feed weighs SDEX trades **and**
   AMM reserves, volume-weighted over a 1-minute window (confirmed by reading
   `reflector-stellar-connector` v4.3.0 this session). Measuring that exactly needs an AMM-reserve model;
   the first version measures SDEX order-book cost-to-move and labels it a lower bound. AMM depth is the
   first planned extension (BUILD-PLAN M2). This matches how Keel and sounding frame the same quantity.
4. **Oracle read from the contract, never guessed.** Classification is by exported function set; every
   parameter (`max_age`, `resolution`, sources, `max_dev`) is read from the oracle, so a new oracle build
   is detected rather than assumed. Unknown oracles get `ORACLE_NOT_LEGIBLE`, not a fabricated window.
5. **Connectivity shim.** Node's default happy-eyeballs attempt timeout makes `fetch` fail with
   ETIMEDOUT on this network where `curl` succeeds; `http.ts` raises `setDefaultAutoSelectFamilyAttemptTimeout`
   and the `Fetcher` retries with endpoint rotation. Three public RPC endpoints are tried in turn.

6. **Fetcher in-run memo (2026-11-08).** One read per request key per run: a fleet scan asks for the same
   order book and SAC metadata many times; the memo keeps the run polite and gives every pool the same
   snapshot of a shared market.
7. **Dashboard reads the scanner's own types** (`import type` from `src/types.ts`) and a JSON built by
   replay, so the UI cannot show a field the scanner does not produce, and cannot be built from live data
   by accident.

## External shapes this depends on (verified this session, may drift — RISKS)

- Blend v1 pool: `Config`/`Name` in instance storage; `ResList`, `ResConfig(asset)`, `ResData(asset)`
  persistent; 9-decimal rates.
- Blend v2/v2.1 pool: `get_config`, `get_reserve_list`, `get_reserve(asset)`; 12-decimal rates.
- Blend oracle-aggregator: `base/decimals/max_age/oracles/asset_configs/lastprice`; one source per asset.
- Reflector/ReflectorPulse: `base/decimals/resolution/prices/lastprice/version`.
- SAC token: `name()` → `"native"` or `"CODE:ISSUER"`.
- Horizon `/order_book`: `asks[].{price,amount}` (amount in base), `bids[].{price,amount}` (amount in counter).
- Horizon `/liquidity_pools?reserves=A,B`: `records[].{id, fee_bp, type, reserves[].{asset, amount}}`.
- Aquarius pool contract: `get_tokens() -> Vec<Address>`, `get_reserves() -> Vec<u128>` (token units),
  `get_fee_fraction() -> u32` (bps), `pool_type() -> Symbol`, `estimate_swap(u32, u32, u128) -> u128`.
- Aquarius API `/pools/?size=100&page=N`: `items[].{address, tokens_addresses, pool_type, swap_killed}`, `next`.
- Blend factory instance `PoolMeta{backstop, blnd_id, pool_hash}`; backstop v2 `reward_zone()`, v1 persistent `RZ`.
- stellar.expert `/contract/{id}/events`: `records[].{topics,bodyXdr,ts}`, `_links.next` (HTTP 402 since 2026-11-08).
