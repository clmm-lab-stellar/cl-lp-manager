<!-- SPDX-License-Identifier: Apache-2.0 -->
# Tasks

One ticket list for the merged project. New tickets use `LLR-NNN`. Each package keeps its own `TASKS.md` with its old ids (`CLP-`, `LRL-`, `DLA-`) as aliases; open ones are pulled here when a milestone needs them.

Status words: `TODO`, `IN-PROGRESS (date)`, `BLOCKED(<reason>) (date)`, `REVIEW (date)` (waiting for the user), `DONE (date, one line)` (set by the user only).

The loop and the tiers are in `ENGINEERING.md` sections 3-4. Each ticket's audit trail is in `work/<ticket>/`.

| Ticket | Milestone | Tier | Title | Depends on | Status |
|---|---|---|---|---|---|
| LLR-001 | M1 | B | Backup and scaffold | — | REVIEW (2026-11-28) |
| LLR-002 | — | — | Decide product name and whether to rename this repository | — | TODO (user) |
| LLR-003 | M2 | B | Move lending-risk-lab, defillama-adapters and cl-lp-manager into one workspace here | LLR-001 | REVIEW (2026-12-08, committed) |
| LLR-004 | M3 | B | CI on every push, Pages from new paths, module doc links, claims check | LLR-003 | REVIEW (2026-12-08) |
| LLR-005 | M3 | B→user | `docs/METHOD.md` v0: transcribe today's flag rule as the code applies it | LLR-003 | REVIEW (2026-12-08; needs the user's approval of METHOD 0.1.0) |
| LLR-006 | M4 | B | `packages/net` and `packages/venues`: one read-only client, one venue layer; replays byte-identical | LLR-003 | REVIEW (2026-12-08, committed) |
| LLR-007 | M4 | B | `scripts/hubble/`: recorded BigQuery captures with provenance; first query USTRY/USDC offers at the YieldBlox ledger | LLR-003 | BLOCKED(needs the user's Google Cloud login) (2026-12-08) |
| LLR-008 | M5 | A | Every venue the feed reads (CL tick depth, stable-swap, Reflector connector record) | LLR-006 | TODO (contract first) |
| LLR-009 | M6 | A | Every pool, every oracle build | LLR-007 | TODO (contract first) |
| LLR-010 | M7 | A | Risk rules, METHOD v1, golden incident suite | LLR-005, LLR-008 | TODO (contract first) |
| LLR-011 | M8 | A | History at any ledger from Hubble state | LLR-007, LLR-010 | TODO (contract first) |
| LLR-012 | M9 | B | Volume cross-check off Stellar Expert; DefiLlama drafts refreshed | LLR-006 | TODO |
| LLR-013 | M10 | B | Asset, pool and curator reports | LLR-010 | TODO |
| LLR-014 | M11 | C | One console, release, drafts | LLR-013 | TODO |
| LLR-015 | — | — | sdex-orderbook README maintenance note (draft in `drafts/`) | — | TODO (user posts) |
