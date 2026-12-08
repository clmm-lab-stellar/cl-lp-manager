# AGENTS (defillama-adapters)

> Module of the merged repository (2026-12-08). The root `CLAUDE.md`, `AGENTS.md`, `ENGINEERING.md` and `docs/GATES.md` come first and win on any conflict; the rules below add to them for this module. Paths below are relative to this folder (`packages/<module>/`).

Follow the root rules first (above). Project specifics:

1. **Never clone, install or run DefiLlama (or any third-party) repository code.** Read upstream files with `gh api repos/<owner>/<repo>/contents/<path>?ref=<sha>` only. Record the commit you read in SPEC.md.
2. **No PRs, issues or comments.** Everything for upstream goes in `drafts/`. The user posts.
3. **Be polite to public endpoints.** Use `HttpClient` (≤ 2 req/s; pass `--interval-ms 1100` when other agents are running). Cache everything; commit fixtures only with `provenance.json`. Big raw captures (a full day of AMM trades is thousands of pages, ~4,700 [E] at the 2026-11-02 rate and ~11,000 [E] at the 2026-11-07 rate) stay in `.cache/`.
4. **Never store a zero for missing data.** Throw (upstream rule). Keep the issuer rule and the one-leg rule in sync between `src/adapters/classicTrades.ts` and `drafts/upstream/helpers/stellar.ts`; `test/drafts.test.ts` fails if they diverge on the fixtures.
5. **Drafts:** files marked `LOCAL SHIM` never go in a PR. Do not add licence headers to upstream-shaped files.
6. **Tickets:** every open-work marker carries a `DLA-NNN` from TASKS.md (`pnpm lint` checks).
7. **Before finishing:** `pnpm check`, `npx tsc -p drafts/tsconfig.json`, update TASKS.md and README Status.
