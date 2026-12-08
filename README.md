<!-- SPDX-License-Identifier: Apache-2.0 -->
# cl-lp-manager: liquidity and lending risk for Stellar

See how much it really costs to move a Stellar price, on every market behind it, before you lend against it.

> **Read-only.** Nothing here signs or sends a mainnet transaction. Cost-to-move figures are estimates `[E]` of moving every modelled market, never a guarantee about an oracle. The vault in `contracts/vault` is **TESTNET ONLY, unaudited and retired**.

This repository now holds three projects that tell one story (December 2026):

| Part | Folder | What it answers today |
|---|---|---|
| Lending risk | `packages/lending-risk` | For each Blend pool reserve: how its price is set, what it would cost to push that price on the SDEX book and the classic AMM, and how that compares with what could be borrowed against it. Includes a replay of the YieldBlox incident. |
| DEX volume | `packages/dex-volume` | How much really trades on SDEX, the classic AMM, Sushi and Phoenix, measured the way DefiLlama counts it. Includes ready-to-review DefiLlama adapter drafts (not submitted). |
| LP backtest | `packages/cl-backtest` | What a concentrated-liquidity range would have earned on real Aquarius and Sushi history, after costs. |

Where it is going, and in what order: `MILESTONES.md` (11 milestones to the MVP: every market the price feed reads, every Blend pool, history at any past ledger, one report and one console). How it is built: `ENGINEERING.md`. What it never does: `docs/GATES.md`. Where each original file went: `MIGRATION.md`.

## Run it

Node 24 (`>= 22.18`), pnpm 10.22.0. Rust 1.97.1 only for the retired contracts.

```
pnpm install                     # one workspace, one lockfile
bash scripts/check.sh            # everything: demo data replay, 128 TS tests, 3 web builds, contract tests
pnpm --dir packages/lending-risk scan           # live read-only Blend scan (public RPC and Horizon)
pnpm --dir packages/dex-volume dla              # volume harness CLI
pnpm --dir packages/cl-backtest cli backtest <pool history fixture>
```

Each package's own README has its details and results. Web apps: `pnpm --dir packages/<module>/web install --ignore-workspace` then `pnpm --dir packages/<module>/web build`. The LP backtest site is live at https://clmm-lab-stellar.github.io/cl-lp-manager/.

Licence: Apache-2.0 (`LICENSE`, `NOTICE`).
