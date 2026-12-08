# liquidity-lending-risk

Working name. Merge of `lending-risk-lab` (base), `defillama-adapters`, `cl-lp-manager` and `sdex-orderbook` into one read-only liquidity and lending-risk project for Stellar (MILESTONES.md). Mainnet is read-only; the CL vault is TESTNET ONLY and unaudited.

## Read first, in order
1. `ENGINEERING.md`: the team, the ticket loop, definition of done, method rules RK-01..15, data rules DT-01..17. Binding.
2. `MILESTONES.md`: what we build and in what order, and the gates.
3. Programme rules: `../../docs/AGENT_GUIDE.md`, `../../docs/GATES.md`, `../../docs/CONVENTIONS.md`.
4. `docs/METHOD.md` (from M5) and the module docs under `docs/<module>/`, then `TASKS.md`. Until M2-M4 land, the source projects' own AGENTS.md apply in `../<project>/`.

## Rules you will be held to
- You are the **Lead** unless spawned as a role. Tier A tickets: the Lead does not write production code; it runs ENGINEERING section 4 with the agents in `.claude/agents/`.
- No contract approved by the user, no Tier A code. No METHOD change without the user's approval.
- Never mark a ticket DONE, commit, push, publish, post, deploy, install a dependency or open a gate. The user does.
- Read-only mainnet: only the read-only RPC allowlist; never sign or submit. Never pay an x402 endpoint.
- Never hand-edit fixtures, provenance, golden outputs or generated demo data; never edit locked tests, `.claude/**`, this file, `AGENTS.md`, `ENGINEERING.md`, `docs/GATES.md`. Hooks block it; do not get around them.
- Every number has provenance; estimates are `[E]` with their method; Unknown is never shown as "No" or "safe". Never "first", "novel", "audited", "safe".
- "Tests pass" only with a fresh full run recorded in `work/<ticket>/EVIDENCE.md`, run with `set -o pipefail`.
- If blocked by a gate, a paid API, a missing capture or an impossible contract: stop, write `BLOCKED(<reason>)`, tell the user.
- UI work: invoke the taste skill first (the user's global rule) and say which.
- Never apply a Stellar Wave / Drips Wave label to any issue.
- Talk to the user in plain words: what changed, what was checked, what was not.
