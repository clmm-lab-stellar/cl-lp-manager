# TESTING — lending-risk-lab

`pnpm test` runs `node --test test/*.test.ts`. All tests are **offline**: pure-function tests need no
network, and the end-to-end tests replay committed fixtures. 29 tests, 8 files (2026-11-08).

## Strategy

- **Pure cores are unit-tested directly.** `costToMoveUp`/`askDepthUpTo` (liquidity), `normaliseReserve`
  + `deviationArmed` (blend/oracle), `classify` (model, via the backtest), `renderMarkdown` (report),
  and the `Fetcher` fixture/refusal logic.
- **The pipeline is tested by replay.** `test/replay.test.ts` runs the whole `scan()` over
  `fixtures/mainnet/` with `mode: "replay"` and asserts: 0 live requests, poolCount = 3, the YieldBlox
  aggregator has no cross-source median, every reserve carries `NO_CROSS_SOURCE_MEDIAN`, and two
  identical replays give byte-identical reports (determinism). It skips if fixtures are absent.
- **The incident is a regression test.** `test/backtest.test.ts` feeds the reconstructed 2026-02-22
  YieldBlox configuration (`fixtures/backtest/yieldblox-2026-02-22.json`, every field sourced) through
  `src/backtest.ts::runBacktest` (the same function `pnpm demo:data` feeds the dashboard) and so through
  the same `classify` the live scan uses and asserts it is flagged manipulable — and that a
  counterfactual with a cross-source median + armed bound is **not** flagged.

- **AMM maths** (`test/amm.test.ts`): `cpCostToMoveUp` against closed-form values computed independently
  in Python before the code was written (1000/1000 pool, 30 bps, target 1.5); the no-fee limit; pools at
  or above target and empty pools cost nothing; `combineVenues` never prices an unmodelled venue; and a
  **recorded cross-check** against the Aquarius USTRY/USDC pool's own `estimate_swap` (diff ≤ 2 stroops;
  measured 0.38).
- **Fleet replay** (`test/replay.test.ts`): backstop discovery from fixtures finds the 8 pools; no
  warnings; for every reserve with AMM depth, total = SDEX share + modelled AMM shares ≥ SDEX share;
  unmodelled venues carry no cost; `borrowingEnabled` is present.
- **Schema conformance** (`test/schema.test.ts`): `out/report.json` carries every required key and only
  allowed enum values at every level.
- **Fetcher memo** (`test/http.test.ts`): an identical request in one run is read once.

## Fixtures

- `fixtures/mainnet/*.json` — captured 2026-11-08 by `node scripts/capture.ts --fixtures fixtures/mainnet`
  (discovery + one pool per scan through one recording Fetcher). 254 files, 8 pools, ledger 65,367,757,
  ~2.1 MB; provenance in `fixtures/mainnet.provenance.json`. Read-only; no keys, no private data.
- `fixtures/mainnet-2026-11-03/` — the earlier SDEX-only 3-pool capture (72 files), kept for
  comparison; replay it with `--no-amm`.
- `fixtures/amm-validation/` — 4 recorded simulations of the Aquarius USTRY/USDC pool
  (`scripts/amm-validation.ts --mode record`), provenance beside it.
- `fixtures/backtest/yieldblox-2026-02-22.json` — the reconstructed incident configuration, hand-written
  from cited primary sources (DK27ss PoC on-chain trace, Keel on-chain evidence, Rekt/Blockaid). Where a
  value is not publicly recoverable (USTRY `c_factor` at the incident, overwritten post-exploit) the
  cited estimate is used and labelled in the file. The order book is not reconstructed: the only cited fact
  (<5 USTRY of asks) is used as an upper bound on depth, so the cost is an upper bound.

## Re-capturing

To refresh mainnet fixtures (e.g. after a pool changes), re-run the record command for the pool ids. The
public RPC is intermittent; record one pool at a time and retry on `fetch failed`. Fixtures are
content-keyed, so re-recording overwrites cleanly and a replay sees the union of what is on disk.

## Not covered by tests

- Live network paths (by design — covered only in live/record runs, which are non-deterministic).
- Aquarius stable/concentrated, Sushi V3, Soroswap and multi-hop depth (LRL-022, not built).
- The web dashboard has no automated UI tests; it is type-checked and was checked by screenshot (light/dark, 1440 and 390 px) on 2026-11-08.
- Non-aggregator, non-Reflector oracles beyond the `sep40-other`/`unknown` fallthrough.
