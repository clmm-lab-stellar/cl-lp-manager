# SPEC — lending-risk-lab

Normative. Interfaces and data formats. The JSON Schema in `schemas/report.schema.json` is the
machine-checkable form of §5.

## 1. Scope

Read-only. The tool reads mainnet state and public APIs and writes two files. It **must not** build,
sign, simulate-for-submission, or submit any transaction, and must not place or cancel any offer. The
only RPC methods it may call are in `READ_ONLY_RPC` (`http.ts`): `getHealth`, `getLatestLedger`,
`getLedgerEntries`, `simulateTransaction`, `getNetwork`, `getVersionInfo`. `postJsonRpc` throws on any
other method.

## 2. Pool discovery

Input: a set of pool-factory contract ids (default: the three known mainnet Blend factories in
`discover.ts::KNOWN_FACTORIES`). For each factory, read its `deploy` events from the stellar.expert
contract-events API and decode each event body to the deployed pool address. Output: a de-duplicated
list of `{pool, factory, factoryLabel, deployedAt}`. A caller may instead pass an explicit pool list,
which bypasses discovery.

**Default since 2026-11-08 (`discoverViaBackstops`)**: the stellar.expert events API answered HTTP 402
(payment required) on 2026-11-08 [V], so the default discovery reads on-chain instead: each factory's
instance storage `PoolMeta.backstop`, then that backstop's reward zone (v2: `reward_zone()`; v1:
persistent `RZ`), united with the pools Blend publishes by name (`discover.ts::PUBLISHED_POOLS`, from
blend-utils `mainnet.contracts.json`). Output `{pool, factory, factoryLabel, backstop, via}`. This is a
**subset** of all deployed pools; `--discover events` keeps the factory-event path (LRL-023).

## 3. Pool read

For a pool, detect the version from its wasm's exported function set:
- **v2 / v2.1** (`get_config` + `get_reserve`): read `get_config` → `{oracle, status, max_positions}`,
  `get_reserve_list`, and `get_reserve(asset)` → `{config, data}` per reserve.
- **v1** (`submit` + `update_pool`, no `get_config`): read instance storage `Config`/`Name`, the
  persistent `ResList`, and persistent `ResConfig(asset)` / `ResData(asset)` per reserve.

Normalisation (`blend.ts`): factor fields (`c_factor`, `l_factor`, `util`, `max_util`) are 7-decimal
fixed point in both versions. `supplied = b_supply · b_rate / 10^rateDecimals / 10^assetDecimals`;
`borrowed = d_supply · d_rate / …`; **v1 rates are 9-decimal, v2 rates are 12-decimal** [P, observed].
`PoolSnapshot` is the output shape (`types.ts`). Pool status names follow Blend's `PoolStatus` enum
(`0 admin_active, 1 active, 2 admin_on_ice, 3 on_ice, 4 admin_frozen, 5 frozen, 6 setup`).

## 4. Oracle resolution and the manipulability model

### 4.1 Oracle resolution (`oracle.ts`)
Classify the pool's oracle contract by its exported functions into
`blend-oracle-aggregator | reflector-sep40 | sep40-other | unknown`, then read, from the contract:
`base` asset, `decimals`, `max_age` (staleness ceiling, s), upstream `oracles[].resolution` (feed
cadence, s), source count, per-asset `max_dev` and `oracle_index`. **`crossSourceMedian` is false for
the Blend aggregator** — it reads one source per asset (`oracle_index`) and takes no median, even when
several sources are registered [P]. A SEP-40 `Asset` is `Stellar(address)` (resolvable) or
`Other(symbol)` (synthetic, e.g. `"USD"`); only the first has an SDEX market.

### 4.2 Price
A reserve's USD price = `oracle.lastprice(Stellar(asset)).price / 10^oracle.decimals`, read by
simulation from the pool's own oracle (so it is exactly the number the pool acts on). `null` when the
oracle returns nothing.

### 4.3 Depth and cost-to-move (`liquidity.ts`, `amm.ts`)
For a reserve with a classic SDEX form, read the `asset`/`quote` order book from Horizon (quote = the
oracle's base asset, or canonical USDC when the base is a synthetic `Other("USD")`, noted). Compute:
- `referencePrice` = mid of best bid/ask (quote per base);
- `costToMoveUp(asks, p0, movePct)` = quote spent consuming asks priced **below** `p0·(1+movePct)`,
  cheapest first. If the ask ladder is exhausted before the target, the move beyond needs no
  counterparty (`exhausted: true`). Pure and deterministic.
- `askDepthAsset` = base-asset depth consumed to the target.

**AMM venues (LRL-015).** With the target `p_t = ref·(1+movePct)` (`ref` = SDEX mid, or the oracle
price when the book is empty), each venue for the **direct** asset/quote pair is priced:
- classic CAP-38 pools from Horizon `/liquidity_pools?reserves=A,B` (`fee_bp`, reserves);
- Aquarius pools discovered from `amm-api.aqua.network/pools/` and re-read **on-chain** by simulation
  (`get_tokens`, `get_reserves`, `get_fee_fraction` in bps, `pool_type`).
For a constant-product pool with asset reserve `x`, quote reserve `y`, fee `f`, `k = x·y`, the gross
quote input that moves its spot `y/x` to `p_t` with the fee kept in the pool is
`u = (y·f + sqrt((y·f)² + 4·p_t·k·(1−f)))/2`, `cost = (u − y)/(1 − f)`, `depth = x − k/u`
(`amm.ts::cpCostToMoveUp`; 0 if the pool is already at or above `p_t`). Validated against the
Aquarius pool's own `estimate_swap` (test `amm.test.ts`, fixture `fixtures/amm-validation`). Stable-swap,
concentrated and swap-disabled pools are listed with `modelled: false` and **never** add cost.
`MarketDepth.costToMoveUp` = SDEX cost + Σ modelled AMM costs; `sdexCostToMoveUp` keeps the SDEX share;
`venues[]` holds the per-venue breakdown; `source` is `horizon-orderbook | sdex+amm | amm-only | none`.

The result is a **sum over the modelled venues** and omits unmodelled pools, multi-hop routes and the
feed's volume-weighting window (RISKS #1: it is a lower bound only on moving every modelled venue, not on
manipulating the oracle, whose weighting may make one venue cheaper). Every figure is
tagged `[E]` with its method. Horizon bid `amount` is in the counter asset; the down side is left
unmeasured to avoid that denomination trap.

### 4.4 Flag decision (`model.ts::classify` — single source of truth)
`usableAsCollateral = enabled ∧ c_factor > 0`. Flags: `NO_CROSS_SOURCE_MEDIAN` (no median),
`SINGLE_SOURCE` (one upstream), `ORACLE_NOT_LEGIBLE` (kind unknown/other), `STALE_WINDOW_WIDE`
(`max_age > wideStaleSeconds`), `DEVIATION_UNBOUNDED` (aggregator and this asset's `max_dev` not armed,
i.e. not `0<max_dev<100`), `THIN_ASK_DEPTH` (`askDepthUsd < thinAskDepthUsd`), `CHEAP_TO_MOVE`
(`costToMoveUsd < cheapToMoveMaxUsd`), `UNPRICEABLE` (no price or no book).
`borrowableAgainstUsd` = free (`supplied − borrowed`) USD across the pool's **other** reserves, when
usable as collateral. `manipulabilityRatio = borrowableAgainstUsd / costToMoveUsd` (null if cost ≤ 0).
**A reserve is `manipulable`** iff usable collateral ∧ borrowable > 0 ∧ (`CHEAP_TO_MOVE` ∨
`THIN_ASK_DEPTH`) ∧ (`DEVIATION_UNBOUNDED` ∨ `NO_CROSS_SOURCE_MEDIAN`).

## 5. Output (`report.json`, schema id `https://sik/lending-risk-lab/report/v0`)

Top level: `{schema, generatedAt, network:"public", mode, asOfLedger, params, factories, poolCount,
pools[], warnings[]}`. Each pool: `{pool, version, name, statusName, borrowingEnabled, oracle,
oracleResolution, reserves[], flaggedReserves, worstRatio}` (`borrowingEnabled` is false when the pool is
on ice, frozen or in setup: new borrows blocked, exposure latent). Each reserve: `{asset, symbol, index, enabled, usableAsCollateral,
cFactor, suppliedUsd, borrowedUsd, borrowableAgainstUsd, priceUsd, depth, costToManipulateUsd, movePct,
manipulabilityRatio, manipulable, flags[], estimates[]}`. `report.md` is a human rendering of the same
data (`report.ts`), and must carry the read-only disclaimer and the lower-bound caveat. Changing any
field here requires updating `schemas/report.schema.json` in the same change.

## 6. CLI (`lrl scan`)

`--mode live|record|replay` (default live; record/replay need `--fixtures DIR`), `--pools C,…` (omit to
discover), `--discover backstops|events`, `--no-amm`, `--out-json`, `--out-md`, and the four model params (`--move-pct`, `--thin-ask-usd`,
`--cheap-usd`, `--wide-stale-s`), `--horizon`, `--rpc`. **replay** performs no network I/O and is
deterministic: identical fixtures produce an identical report (modulo `generatedAt`/`asOfLedger`).

## 7. Reproducibility

Every network answer passes through `Fetcher` (`http.ts`), keyed by a SHA-256 of the URL (or
`rpc:<method>`) and the request body. `record` writes one JSON file per answer under `--fixtures`;
`replay` serves only from them and throws `FixtureMissing` for anything absent. Within one run an
identical request is answered from memory (one read per key), so every pool in a report sees the same
snapshot of a shared market. Simulation envelopes are
built with sequence 0, fee 100, no time bound and no signature, so fixture keys are stable and the
transaction could not be submitted.
