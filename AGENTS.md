# AGENTS (liquidity-lending-risk)

Any coding agent (Claude Code or other) follows `CLAUDE.md` and `ENGINEERING.md` in this folder. They are binding and only the user edits them.

Short version:
1. Read-only mainnet. Only the read-only RPC allowlist; never sign, submit, or pay an x402 endpoint. The CL vault is testnet-only.
2. Every number comes from a recorded capture with provenance. Estimates are `[E]`. Unknown is never "No".
3. Recorded data (fixtures, provenance, golden outputs, demo JSON) is written by scripts only.
4. Tests first, locked in `work/<ticket>/tests.lock`; a different agent reviews; the user sets DONE and commits.
5. Flag logic lives only in `classify`, and thresholds only in `docs/METHOD.md` (versioned, user-approved).
6. No commits, pushes, PRs, posts, installs or deploys. Drafts go in `drafts/`, marked DRAFT, NOT SENT.
7. Never "first", "novel", "audited" or "safe". No code copied from DefiLlama or rival projects; upstream is read via `gh api` only.
