# Build plan: defillama-adapters

| Milestone | Tickets | Acceptance | Estimate [E] | State (2026-11-03) |
|---|---|---|---|---|
| M0 Prior art + interface | DLA-001, DLA-002 | PRIOR-ART.md verdict; SPEC.md §1 with commit and paths | 0.5 day | done |
| M1 Harness + classic adapters | DLA-003..005 | live + offline runs; unit tests; issuer rule | 1 day | done |
| M2 Soroban adapters | DLA-006, DLA-008 | factory discovery, RPC events, decoding tests | 1 day | done |
| M3 Fixtures + drafts | DLA-009, DLA-012 | two fixture sets replay offline; Horizon drafts equal local adapters | 0.5 day | done |
| M4 Cross-check | DLA-011, DLA-017 | XLM/USDC 24 h vs Stellar Expert and Horizon aggregations recorded | 0.5 day | see TESTING.md §4 |
| M5 Dune validation (user) | DLA-010 | three days per Dune draft within 1% of RPC numbers | 0.5 day of user time | blocked: needs Dune account |
| M6 Quality before PRs | DLA-013, DLA-014, DLA-016 | wash review, 7-day table, history source decided | 2 days | todo |
| M7 Fees | DLA-015 | fee drafts with breakdown labels | 1-2 days | todo |

Estimates are agent guesses, not measured.
