# Risks: defillama-adapters

| Id | Risk | Effect | Mitigation / status |
|---|---|---|---|
| R1 | Dune SQL in the Sushi/Phoenix drafts never ran (no Dune account) | PR fails review or, worse, the regexes silently match nothing | Drafts throw when events cannot be decoded; DLA-010 asks the user to run them on Dune before opening |
| R2 | Horizon public history is rolling (~410 days; oldest ledger closed 2025-09-18 on 2026-11-03) | SDEX/AMM refills before that date fail; `start` slides | Stated in drafts and PR; Dune `history_trades` variant offered (untested); DLA-016 |
| R3 | Request cost of the Horizon adapters | ~20 pages/hour for SDEX, ~200 pages/hour for AMM (measured 2026-11-02 12:00 UTC, mostly spam-pool trades with no core asset). Upstream rejects adapters that strain public endpoints | Numbers given in PR; Dune variant as fallback; possible per-pool filter later (only pools holding a core asset) |
| R4 | Phoenix volume is tiny ($12.67 in a 2 h sample; 0 in another hour) | Maintainers may decline; zero days | PR draft says so and leaves the decision to the user |
| R5 | Wash / bot trading on SDEX and AMM (e.g. 514 SHX/XLM trades for $5.2k in one hour) | Inflated volume; upstream blocks listings with unexplained volume | DLA-013 review before PR; upstream asks to keep heuristics out of PR text |
| R6 | Issuer rule is broad: any trade where an issuer of either asset is a party | Could drop genuine market-making by an issuer | Measured effect is dominated by Circle 1:1 conversions; listed in methodology; review in DLA-013 |
| R7 | One-leg rule ignores trades without USDC/EURC/XLM | Undercounts venues whose volume is in other pairs (AQUA/yXLM etc.) | Same rule upstream uses (`addOneToken`); counts reported in diagnostics |
| R8 | Phoenix bought-side uses `return_amount` (net of pool fee) | Slight undercount on that side | Documented in methodology |
| R9 | RPC retention (~7 days) for local Soroban measurement | Older windows throw | Explicit error; fixtures cover recent windows only |
| R10 | Upstream repos report no licence | Contribution terms unclear | No upstream code copied (G-LICENCE); drafts README leaves terms to the user |
| R11 | Phoenix contracts repo is GPL-3.0 | Copying would breach G-LICENCE | Only facts (addresses, event names) taken; no code |
| R12 | Front-ends already report part of the AMM volume (`dexs/Scopuly`, `dexs/stellarx`) | Double counting across listings | Scopuly is `doublecounted: true`; PR text names both; StellarX has no listing |
| R13 | Stellar Expert's contract-events endpoint is paywalled (HTTP 402, 2026-11-08) [V] | Sushi/Phoenix pool discovery lost its full-history source | DLA-019 fallback: committed snapshot (through ledger 65,287,832) + RPC factory events after it. Works only while that ledger is inside RPC retention (~7 days, until about 2026-11-10 [E: 120,960 ledgers at ~5 s]); then the adapters throw instead of undercounting. DLA-025 refreshes it. Upstream drafts are unaffected (they use Dune) |
| R14 | Dashboard read as "DefiLlama numbers" | Investor misreads local USD as published figures | Every figure carries a recorded-capture chip; a notice says local USD is a measurement aid; footer says not affiliated |

## Gates touched

- G-OUTREACH: PR texts and the StellarBroker question are drafts only.
- G-NOVELTY: no "first" claims; PRIOR-ART.md wording rule.
- G-LICENCE: see R10, R11. `@stellar/stellar-sdk` (Apache-2.0) is a normal dependency, not copied code.
- G-VALUE, G-SECRETS: no keys, no writes; all network use is read-only GET / JSON-RPC reads.

## Open questions

- Does Stellar Expert's `ledger-stats.trades` include Soroban swaps? (DLA-017)
- Does Horizon `/trade_aggregations` include liquidity-pool trades? (answered by the cross-check; TESTING.md §4)
