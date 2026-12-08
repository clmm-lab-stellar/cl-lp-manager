# AGENTS (lending-risk-lab)

> Module of the merged repository (2026-12-08). The root `CLAUDE.md`, `AGENTS.md`, `ENGINEERING.md` and `docs/GATES.md` come first and win on any conflict; the rules below add to them for this module. Paths below are relative to this folder (`packages/<module>/`).

Follow the root rules first (above). Project specifics:

1. **Read-only, always.** Never build, sign, simulate-for-submission, or submit a transaction; never
   place/cancel an offer. Only the methods in `src/http.ts::READ_ONLY_RPC` may be called; `postJsonRpc`
   enforces it. Do not weaken that check.
2. **Never invent numbers.** Every estimate is tagged `[E]` with its method. Cost-to-move is an
   estimate of moving every modelled venue, never a floor on an oracle attack (RISKS #1) (SDEX + classic CP + Aquarius CP since LRL-015; stable/concentrated/Sushi/multi-hop
   excluded, LRL-022). Keep that caveat in every output, doc and UI. `crossSourceMedian` is tri-state: `null` means the oracle
   build was not read, and the UI must show Unknown, never "No".
3. **One flag rule.** The manipulability decision lives only in `src/model.ts::classify`. The live scan
   and the backtest both call it. Do not fork the rule; change it in one place and update both the
   replay and backtest expectations.
4. **Reproducibility.** Add network reads only through `Fetcher`. Any test that touches the pipeline must
   run in `replay` mode against committed fixtures and stay deterministic. Capture new fixtures by script
   (`pnpm scan --mode record`), never by hand; the public RPC is flaky, so record one pool at a time.
5. **Oracle/pool shapes are read, not guessed.** Classify by exported function set; read every parameter
   from the contract; unknown oracles get `ORACLE_NOT_LEGIBLE`. If a shape changed on-chain, fix the
   reader and note it in ARCHITECTURE "External shapes".
6. **Stubs** throw with a real `LRL-NNN` ticket from `TASKS.md`; `pnpm lint` fails otherwise. No TODO
   without a ticket id. Every `.ts` file starts with the Apache-2.0 SPDX header.
7. **No outreach, no commits.** Draft any message to pool admins/Script3 in `drafts/`. The user posts and
   commits.
8. **Before finishing:** `pnpm check`, update `TASKS.md` with date + one line, and (if you may not edit
   the kit's `docs/CHANGELOG.md`, outside this repository) put the changelog line in your report. Tag new doc facts [P][S][V][I][E][U]
   with a date.

Cross-project needs go under "Cross-project requests" in `TASKS.md`; stop rather than editing another
project.

Demo surface (since 2026-11-08): `web/` reads only `web/src/data/demo.json`, built by `pnpm demo:data`
(replay, no network). Never hand-edit that JSON, never add mock data; every figure in the UI carries a
provenance chip. UI work follows the kit `design/DESIGN.md` and the user's taste-skill rule.
