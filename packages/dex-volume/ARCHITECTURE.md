# Architecture: defillama-adapters

```
src/
  net/http.ts            HttpClient: cache-first, rate-limited (≥550 ms), retrying, offline mode; gzip JSON cache entries
  stellar/assets.ts      classic asset -> SAC id, core-asset allowlist (XLM, USDC, EURC), leg preference
  stellar/horizon.ts     time -> ledger search, exact-ledger-range trade paging, trade_aggregations
  stellar/rpc.ts         getEvents in 2,000-ledger chunks with cursor paging; Symbol/String topic encoders
  stellar/expert.ts      Stellar Expert contract event history; ScVal decode
  harness/types.ts       FetchOptions / Balances / SimpleAdapter mimic of upstream (subset)
  harness/window.ts      makeOptions, runAdapter (v1 = one UTC day)
  harness/usd.ts         local USD valuation (USDC=1, XLM/EURC VWAP vs USDC from Horizon)
  adapters/classicTrades.ts  shared SDEX/AMM logic (issuer rule, one-leg rule)
  adapters/{sdex,stellarAmm,sushiStellar,phoenix,stellarBroker}.ts
  adapters/soroban.ts    factory pool discovery (Stellar Expert, else pool-registry snapshot + RPC delta) + pool event collection
  crosscheck/sdex.ts     XLM/USDC 24 h comparison vs Stellar Expert and Horizon aggregations
  cli.ts                 list | run | capture | crosscheck-xlm-usdc
drafts/upstream/         upstream-shaped files (+ LOCAL SHIM modules so they type-check and run here)
scripts/draft-loader.ts  module hooks: extensionless imports and bare JSON imports for drafts
fixtures/<set>/          http/ cache + expected.json + provenance.json
fixtures/pool-registry/  factory-event snapshots (DLA-019) + provenance.json
scripts/demo-data.ts     fixtures -> web/src/data/demo.json (dashboard data, deterministic)
scripts/pool-registry-snapshot.ts  rebuild the pool snapshot from recorded responses
web/                     investor dashboard (Vite + React + Tailwind v4, static); web/src/lib/classify.ts = browser copy of the trade rules
```

## Data flow

```
window [start,end) ──► Horizon /ledgers/{seq} search ──► [fromLedger, toLedger)
   │
   ├─ SDEX / AMM: Horizon /trades?trade_type=… cursor=fromLedger<<32 … stop at ledger ≥ toLedger
   │      └─ per trade: issuer? skip : core leg? add : skip
   │
   └─ Sushi / Phoenix: Stellar Expert factory events (≤ end) ──► pool set
          └─ RPC getEvents(fromLedger,toLedger, pools × topic filter) ──► decode ──► core leg
                                    │
                         Balances {stellar:<C…>: base units} ──► expected.json / CLI JSON (+ local USD)
```

## Decisions

1. **Ledger ranges, not timestamps.** Horizon paging tokens embed the ledger, so a window maps to an exact half-open ledger range. One ledger-close search per boundary (~10 cached requests) beats comparing time strings and gives the same range to every source.
2. **One leg, core assets only** (USDC > EURC > XLM). Mirrors upstream `addOneToken` and avoids pricing long-tail tokens. Cost: trades between two non-core assets are invisible (207 of 3,533 SDEX trades and 36,517 of 39,188 AMM trades in the sampled hour; mostly tiny bot trades in spam pools [I]).
3. **Issuer trades excluded.** Found by measurement: in 2026-11-02 12:00 UTC, $3.26M of $3.29M SDEX "volume" was Circle's USDC issuer swapping USDC 1:1 for another asset. Upstream treats mint/redeem as non-volume.
4. **Two sources for Soroban venues.** RPC `getEvents` for local measurement (exact, but ~7-day retention); Dune `history_contract_events` for upstream drafts (full history, accepted upstream for Soroswap) but untested here.
5. **Cache = fixtures.** The same cache format serves live runs (`.cache/`, gitignored) and committed fixtures; tests replay offline and fail on any network access.
6. **Drafts run on shims.** Upstream-shaped files import upstream module paths; local shim modules at those paths adapt them to the harness so the Horizon drafts are tested against the same fixtures as the local adapters.
7. **Pool registry fallback (2026-11-08).** Stellar Expert started answering 402 for contract events. Rather than pay or scrape, pools come from the last recorded Stellar Expert responses plus RPC factory events after them; the adapter throws once the gap leaves RPC retention, so it can fail but cannot silently undercount.
8. **Dashboard data is derived, not typed.** `scripts/demo-data.ts` reads only committed files; `test/demo-data.test.ts` fails if `web/src/data/demo.json` is stale. The browser's live sample reuses the trade rules through `web/src/lib/classify.ts`, tested equal to `addTrade` on 42,800 recorded trades.
