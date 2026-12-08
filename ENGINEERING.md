<!-- SPDX-License-Identifier: Apache-2.0 -->
# Engineering

Date: 2026-11-28. How this project is built:
- who does what, and the loop every ticket goes through;
- what "done" means;
- the method and data rules, learned from teams on other chains that built risk tools and data pipelines and saw them fail.

This file adds to the programme rules (`docs/AGENT_GUIDE.md`, `docs/GATES.md`, `docs/CONVENTIONS.md`) and to the gates at the top of `MILESTONES.md`. It does not replace them. Where they conflict, the stricter rule wins.

Sources, all read 2026-11-28 unless marked. Bracketed codes point to these notes:

| Note | What it covers | Codes |
|---|---|---|
| [`research_notes/engineering/risk_engineering_practices.md`](research_notes/engineering/risk_engineering_practices.md) | How Gauntlet, Chaos Labs, LlamaRisk, Euler, Steakhouse, Credora, Block Analitica, Risk DAO and Morpho build and validate risk tooling. 15 incidents, YieldBlox to PT-reUSD. | RULE-nn, [Rn] |
| [`research_notes/engineering/data_engineering_practices.md`](research_notes/engineering/data_engineering_practices.md) | DefiLlama, Dune Spellbook, The Graph, Substreams, reth, Horizon, stellar-etl, Hubble, Galexie, order-book rebuilds (Binance, dYdX, OKX), AMM maths ports (curve-math, Orca), LP backtests. 20 failures. | R-nn, [Dn] |
| [`research_notes/engineering/agent_team_patterns.md`](research_notes/engineering/agent_team_patterns.md) | How to run AI agents as an engineering team. Copied from confidential-stablecoin-kit, dated 2026-11-24. | [Sn] |

Prior art for this file: `../confidential-stablecoin-kit/ENGINEERING.md`. It has the same loop and roles; the crypto rules there are replaced here by method and data rules.

## 1. Principles

1. **Every number is a claim. A claim needs a recorded run.**
   - We sell numbers: cost to move a price, borrowable value, volume, LP returns. Each one comes from a recorded capture with provenance, and from code that ran against it.
   - Estimates are tagged `[E]` with their method.
   - "Tests pass" counts only with a fresh, full, unpiped run in `EVIDENCE.md`. In one audit, 80 of 357 "tests pass" claims had no backing run [S17].
2. **The writer never grades its own work.** Agents rate their own work too kindly [S9]. Every Tier A change is reviewed by agents that did not write it. They see the diff and the contract, not the writer's account of it.
3. **Tests first, then locked.** Models edit or weaken tests to get a green run [S14][S15][S18].
   - Tests are written from the contract before the code.
   - They are then hashed into `tests.lock`, and a hook blocks edits to them.
4. **Recorded data is never edited by hand.** Fixtures, provenance files, golden outputs and generated demo data are written only by scripts. A hook blocks hand edits.
5. **Unknown is not safe.** Missing or unreadable data gives `INSUFFICIENT_DATA` or `Unknown`. That ranks above "pass" and is never shown as "No" [RULE-13].
   - Never store a zero for missing data. DefiLlama's rule is the same: "never swallow errors silently" [D1].
6. **Hard rules live in hooks and deny rules, not prose** [S1]. See section 10.
7. **Blocked is a valid outcome.** If a gate, the network or the contract makes a task impossible, stop with `BLOCKED(<reason>)`. Never work around a gate. Reward hacking is 3-6x higher on impossible tasks [S11].
8. **Method before code.** A change that alters a flag, a threshold or a number shown to a user starts with `docs/METHOD.md`, versioned (section 6, RK-11).
   - The users the research found (curators, LlamaRisk, Morpho governance) all ask for methods that are open and reproducible [RULE-09].
   - The main complaint about closed risk oracles was "no ability to independently verify" [R19].
9. **Small changes, one writer per file set.**
   - About 100 changed lines is a reasonable change [S26].
   - Reviewers may run in parallel; writers may not [S12].
   - Use at most 3-5 agents per ticket [S3].
10. **Honest words.**
    - Never say "first", "novel", "audited", "safe", "secure", "guaranteed" or "real-time" unless it is measured.
    - Cost to move is "an estimate of moving every modelled venue". It is never "the cost to attack".
    - Every report says what it does not cover (RK-12).

## 2. The team

The main Claude Code session is the **Lead**. Every other role is a subagent in `.claude/agents/`.
- No subagent has the `Agent` tool.
- Only the Capture runner touches the network.
- **The user is the release manager.** Only the user commits, pushes, posts, deploys, approves installs, approves contracts and method changes, sets a ticket to DONE, and opens a gate.

| Role | File | Does | Writes | Never |
|---|---|---|---|---|
| Lead | main session | Picks and sizes the ticket. Spawns roles and passes artefacts between them. Keeps `TASKS.md` status. Escalates to the user. | `TASKS.md` status line, `work/<ticket>/` | Write production code on Tier A. Mark DONE. Give reviewers its own summary instead of the diff. |
| Method owner | `method-owner.md` | Turns a ticket into a one-page contract. Lands METHOD/SPEC changes first, with a version bump and a changelog entry. | `work/<ticket>/CONTRACT.md`, `docs/METHOD.md`, `docs/METHOD-CHANGELOG.md`, `docs/**/SPEC*.md`, ADR drafts | Write code or tests. Invent a number. Change a threshold without a method version. |
| Capture runner | `capture-runner.md` | Records the mainnet captures the contract names, through the project's capture scripts only. Read-only, rate-limited, one pool or range at a time. | `.cache/`, and fixtures and provenance only through scripts. `work/<ticket>/CAPTURES.md` | Hand-edit any captured file. Call any method outside the read-only allowlist. Pay an x402 endpoint. Write code. |
| Test author | `test-author.md` | Writes failing tests from the contract only, before any code: unit, property, differential, replay and golden. Locks them. | test files, `work/<ticket>/tests.lock`, `red.log` | Read the implementation first. Write tests that pass trivially. Hand-write fixtures. |
| Implementer | `implementer.md` | Makes the locked tests pass with the smallest change inside the files in scope. | source files in scope | Edit locked tests or recorded data. Special-case known inputs. Add a dependency. Touch files outside scope. Declare done. |
| Model reviewer | `model-reviewer.md` | Fresh-context correctness review of maths and data: rules RK and DT, units, decimals and i128, rounding direction, look-ahead, venue coverage, whether the diff matches METHOD and the contract. | `work/<ticket>/REVIEW-model.md` (via the Lead) | Edit anything. Report style. Accept "intended" without a METHOD or SPEC line. |
| Safety reviewer | `safety-reviewer.md` | Fresh-context review of gates and code safety: read-only allowlist, G-VALUE on the vault, secrets, licence and NOTICE, dependencies and advisories, panics on malformed XDR, rate limits. | `work/<ticket>/REVIEW-safety.md` (via the Lead) | Edit code. Publish vulnerability detail. Call anything "safe" or "audited". |
| Verifier | `verifier.md` | Re-runs every check from the final tree and the contract's evidence list. Records the red run and the final run. | `work/<ticket>/EVIDENCE.md`, `work/<ticket>/logs/` | Fix code. Pipe a run without `pipefail`. Report an old or narrowed run as current. |
| Claims auditor | `claims-auditor.md` | Reads every new user-facing string, report, doc, UI label and draft. Checks gate wording, `[E]` tags, provenance chips, out-of-scope lines and "DRAFT, NOT SENT". | `work/<ticket>/REVIEW-claims.md` (via the Lead) | Reword banners. Turn an estimate into a fact. |

Read-only reviewers have no Edit or Write tool. The Lead saves their reports into `work/<ticket>/`.

## 3. Risk tiers

A ticket's tier is set by what it can change for a user. It is not set by how hard it is.

| Tier | Applies to | Roles used | User approves contract before code |
|---|---|---|---|
| **A** | Anything that can change a flag, a number shown to a user, or which pools and venues are counted: `classify` and the method; cost-to-move maths; venue and oracle readers; the event index; history replay; volume rules; the state verifier. Milestones M7, M8, M9, M10, M11, M12, and any later change to these paths. | All nine, at most 5 at once (writers in sequence, then reviewers in parallel) | Yes |
| **B** | Moves and wiring whose acceptance is mechanical (test counts, byte-identical replay outputs): M1, M2, M3, M4, M5, M6. M13 joins B because it only composes numbers that already exist; any new ratio or field in a report makes that part Tier A. | Implementer, one combined reviewer (model reviewer with a gate checklist), Verifier. Add the Safety reviewer if the read-only allowlist, the fetcher or the vault is touched (M6 always). | No |
| **C** | UI and release: M14, M15 | Taste skill first (the user's global rule), then Implementer, Verifier (Playwright at 375 px, light and dark, every figure has a chip), Claims auditor | No; the user approves any deploy |

When in doubt, use the higher tier.

## 4. The ticket loop

This is the Tier A loop. Tiers B and C drop the steps listed in section 3.

1. **Pick and size (Lead).**
   - Take the lowest-numbered TODO whose dependencies are DONE.
   - Split anything well over about 100 changed lines.
   - Set `IN-PROGRESS (date)` and create `work/<ticket>/`.
2. **Contract, then user approval (Method owner).**
   - Write `CONTRACT.md` from appendix A. It holds:
     - checkable acceptance criteria and the files in scope;
     - the gates touched and the RK/DT rules covered;
     - the captures needed (venue, pool, ledger or range), the evidence to collect, **what these checks cannot catch**, and what is out of scope.
   - A METHOD change lands first, with a version bump and a changelog entry.
   - The Lead asks the user to approve. No code before approval.
3. **Capture (Capture runner), if the contract names new data.**
   - Use the capture scripts only, record mode, read-only allowlist, one pool or range at a time.
   - Provenance comes from appendix C.
   - Write a list of what was captured, and its SHA-256s, into `CAPTURES.md`.
   - A capture that fails or is rate-limited is reported, never filled in by hand.
4. **Red (Test author).**
   - Write failing tests from the contract and METHOD only, against the recorded captures.
   - Each test names the rule it guards (RK-nn, DT-nn).
   - The Verifier runs them and records that they fail for the stated reason, not on a compile error.
   - Then write `tests.lock`. From then on the hook blocks edits to those files.
5. **Green (Implementer).**
   - Make the smallest change, with structural and behavioural changes in separate steps.
   - Run offline (replay); no network in tests.
   - If stuck: `BLOCKED(<reason>)`.
6. **Review (Model reviewer and Safety reviewer, in parallel, fresh context).**
   - Each reviewer gets only the diff, `CONTRACT.md`, and the relevant METHOD and SPEC sections.
   - Every finding has file:line, why, and a failing input or reproducer.
   - Correctness and safety only; no style.
7. **Fix (Implementer).**
   - Fix correctness and safety findings only.
   - A disagreement goes to the Lead with the METHOD line. If it is still open after two rounds, it goes to the user.
8. **Verify (Verifier).**
   - Run from the final tree:
     - `bash scripts/check.sh` with `set -o pipefail`;
     - `sha256sum -c work/<ticket>/tests.lock`;
     - the replay twice, cold and then resumed, which must be byte-identical (DT-16);
     - the golden incident suite (RK-10);
     - every item in the contract's evidence list.
   - Write `EVIDENCE.md` (appendix B).
9. **Claims audit (Claims auditor).** Run `scripts/check-claims.sh` once it exists (M5), and read every new string, report line, UI label and draft.
10. **Sign-off (user).**
    - The user reads the contract, the reviews, the evidence and the diff.
    - The user commits, sets DONE with a date and one line, and adds the CHANGELOG entry.

**Milestone wrap-up (Lead, then the user).**
1. Run the full checks on the final tree.
2. For Tier A milestones, one fresh reviewer is asked to **break the milestone's claim**. Examples: find a reserve the scan misses; a venue the oracle reads that we do not price; a ledger where `sdx` and the archive disagree; a volume fixture we double count.
3. Re-check the gates.
4. Set the MILESTONES status to `done` only when the evidence is committed.
5. Draft a public update with a real capture. It is plain words, for people (the user's rule).

## 5. Definition of done

The programme Definition of Done (`docs/AGENT_GUIDE.md`), plus:

- **Tier A only:** the user approved the contract before any code, and approved any METHOD change.
- `tests.lock` is unchanged since the red run. Any change was approved by the user and noted in `CONTRACT.md`.
- Every review is closed, with no open correctness or safety finding.
- `EVIDENCE.md` lists every command, with its exit code, a start time after the last edit, the tree hash and the log path. It also lists what was not run, and why.
- The replay is byte-identical across two runs. The golden incident suite is green, and its false-positive count is recorded.
- Every new output carries the provenance block (appendix C).
- The claims audit is clean.
- "What these checks cannot catch" is written in the contract and repeated in any README or report that states a result.
- The user set DONE. No agent sets DONE.

## 6. Method rules (risk)

These come from real tools and real failures (Section 2 of `risk_engineering_practices.md`). About half the losses there were not "an attacker moved a deep market". They were:
- a dead or thin source;
- a derived price path;
- a frozen price;
- a permissions bug.

So the rules below cover more than the depth model. Each rule has a home milestone and applies to every later change from then on.

| # | Rule | Failure it prevents | From |
|---|---|---|---|
| RK-01 | **One flag is one inequality, in both directions.** It compares the cost to move the price with the value the move can extract.<br>- Upside: pump the collateral, borrow.<br>- Downside: dump to trigger liquidations, or dump a borrowed asset.<br>- The break-even move comes from the reserve's own factors (Blend analogue of Euler's 1/(CF×BF)−1: 1/(c_factor×l_factor)−1 [E]).<br>- Each term is its own output field. The rule lives only in `classify`. | Euler and Chaos Labs method [R9][R11]; today's rule is one-directional | M9 |
| RK-02 | **Model the oracle's real read path.** Record, per reserve:<br>- the adapter;<br>- the aggregation (latest, median, VWAP, TWAP);<br>- the resolution, window, `max_age` and `max_dev`.<br>With no median, the cheapest single input sets the cost. | YieldBlox adapter took the latest price with no median [R2] | M10 |
| RK-03 | **Price persistence, not one touch.**<br>- Compute the cost to hold the move for the N oracle periods needed to pass the deviation check.<br>- Blend's `max_dev` compares only consecutive updates. | YieldBlox persisted across two updates [R3][R5]; Venus THE guard gave way after about 37 min [R27] | M9, M11 |
| RK-04 | **Dead-market detector, whatever the depth.**<br>- Flag on unique makers ≤ 1, window volume below a floor, or minutes since the last trade above a ceiling.<br>- Trade-driven sources need a volume-based cost, not only a book-walk. | YieldBlox: under $1/h volume, about 1 maker, a 0.05 USTRY buy moved the price about 100x [R2] | M12 (volume), M9 |
| RK-05 | **Two arbitrage bounds.**<br>- Report a no-arbitrage bound and an instant-arbitrage bound.<br>- Default to no-arbitrage for thin assets.<br>- Credit arbitrage only where cross-venue counterparties are observed. | Euler assumed instant arbitrage [R8]; Chaos Labs disagreed for thin tokens [R11] | M9 |
| RK-06 | **Walk the real liquidity, cheapest venue first.**<br>- Walk offers and ticks; TVL is not depth.<br>- The cost of exhausting one side is the hard upper bound. | Chaos Labs, Euler grading [R7][R11] | M9 |
| RK-07 | **Publish lending-market size ÷ oracle-venue depth** for every reserve. | PT-reUSD: market 7.5x the oracle pool; about $320k of trading led to about $36M of liquidations [R34][R35] | M13 |
| RK-08 | **Derived and composite prices get their own checks.**<br>- Covers share prices, exchange rates and products of feeds.<br>- Each needs a unit check against an independent price. | Moonwell cbETH at about $1.12 [R28]; Aave CAPO −2.85% [R20]; Cream and Venus donations | M10 |
| RK-09 | **Every flag ships with its inputs.**<br>- Ledger, fixture SHA-256s, venue snapshots, oracle config, method version, assumption set.<br>- Reproducible offline. | LlamaRisk on closed risk oracles: "no ability to independently verify" [R19] | M6 (block), M13 (reports) |
| RK-10 | **Golden incident suite in CI.**<br>- The YieldBlox replay must flag **at a ledger before the first borrow**, not just "at some point".<br>- Add synthetic cases: single-maker VWAP, persistence past `max_dev`, composite unit error, donation-inflated rate.<br>- Keep a clean set of healthy reserves to count false positives. | Gauntlet calibrates on Black Thursday [R16]; CAPO needed a fork test [R20] | M11 (first cases at M9) |
| RK-11 | **The method is versioned.**<br>- Thresholds and the flag rule change only through `docs/METHOD.md`: version bump, `METHOD-CHANGELOG.md` entry, golden suite re-run.<br>- The user approves it.<br>- Two independent reads: Model reviewer plus the user. | Steakhouse two-person QC [R24]; Aave stewards bound each change [R22] | M5 onward |
| RK-12 | **Every report states what it does not cover.**<br>- Not covered: oracle admin keys, issuer and credit risk, contract bugs, off-chain events.<br>- It also says who can write to each oracle and pool. | Gauntlet leaves oracle risk out of scope [R16][R17]; KiloEx was a permissions bug [R44] | M13 |
| RK-13 | **Unknown ranks above pass.** `INSUFFICIENT_DATA` and `ORACLE_NOT_LEGIBLE` are shown, counted and never mapped to "safe". | Gauntlet refuses to simulate on fake data [R17] | always |
| RK-14 | **Frozen and divergent prices.**<br>- Compare the oracle price with an independent market price.<br>- Flag "oracle did not move while venues moved".<br>- The top-holder share of collateral comes in Part 2. | xUSD hardcoded at $1.27 while trading near $0.26 [R33]; Venus LUNA floor [R40] | M13 (divergence), Part 2 |
| RK-15 | **Rank by time to exploit, and name the fastest lever** (cap to 0, c_factor to 0, pool status). | Moonwell fix took a 5-day vote [R28]; CAPO liquidations ran before any human acted [R20] | M13 |

## 7. Data rules

These come from Horizon, stellar-etl, Hubble, DefiLlama, Dune, The Graph, reth and the order-book and AMM-math failures (Section 2 of `data_engineering_practices.md`).

| # | Rule | Failure it prevents | From |
|---|---|---|---|
| DT-01 | **Venue maths is registered only after it matches the venue exactly.**<br>- Test it differentially against the pool's own quote via `simulateTransaction` at a pinned ledger, recorded as a fixture.<br>- The match must be stroop-exact.<br>- A pool type or pool that fails is not priced; it shows `Unknown`. | curve-math registers no pool that fails `get_dy` [D35] | M9 |
| DT-02 | **Each piece of maths has one implementation.**<br>- If TypeScript and Rust both carry it, both run the same golden vectors in CI.<br>- Decide by ADR at M9 whether the CL and stable-swap maths moves to Rust and is compiled to wasm, as Orca does. | Orca's TS core is built from its Rust crate [D36]; hand ports drift | M9 (ADR) |
| DT-03 | **Rounding direction is a written invariant.** Property-test it: a swap never returns more than its reserves, and rounding favours the pool. | Balancer, KyberSwap, Curve/Vyper [D31][D33][D34] | M9 |
| DT-04 | **Never apply data across a gap.**<br>- Ledger `N+1` must carry `previous_ledger_hash == hash(N)`, and event cursors must strictly increase.<br>- On a gap, rebuild from a snapshot. | Binance book rule [D24]; Galexie `detect-gaps` [D43] | M7 |
| DT-05 | **Anchor the lake to a trusted hash.**<br>- Verify the header chain back to a history-archive checkpoint, and check `networkPassphrase`.<br>- SEP-54 lakes carry no proof. | SEP-54 [D42]; core `verify-checkpoints` [D46] | M7 |
| DT-06 | **Run a checkpoint state verifier.**<br>- At checkpoints, compare `sdx`'s rebuilt offers and pool reserves with the archive bucket state.<br>- On a mismatch, mark the output invalid and stop serving it. | Horizon's state verifier blocks endpoints on a mismatch [D47][D48] | M8, M11 |
| DT-07 | **Book invariants fail the run, never repair it.** No crossed book, no zero levels, strictly sorted levels. | dYdX's indexer needs repair jobs [D28] | M8 |
| DT-08 | **Compare old and new by whole-output hash.**<br>- Same range, canonical sorted dumps, SHA-256 first, `diff` only on a mismatch.<br>- Excluded fields are listed with the reason. | Horizon `verify-range` (skips `tx_meta`, and says why) [D49] | M2 onward |
| DT-09 | **Golden files change only on purpose.**<br>- Regenerate only with an explicit `--update` flag.<br>- Every diff is reviewed as a finding.<br>- CI enforces a fixture size budget. | stellar-etl [D51]; Dune seed size [D12] | M5 |
| DT-10 | **Reconcile on full runs.**<br>- Contiguity; per-ledger counts match the header; no negative balances.<br>- Known exceptions sit in a tested registry file. | Hubble dbt tests [D52] | M7, M11 |
| DT-11 | **Volume rules are fixtures.**<br>- One side only; never maker plus taker; never base plus quote; user swaps only.<br>- Path payments count each hop; LP fills are covered.<br>- Self-trades go in a separate published series, not deleted. | DefiLlama CI does not cover double counting or wash trading [D2][D4]; Aster delisting [D10] | M12 |
| DT-12 | **Provenance on every output (appendix C).** CI fails if it is missing. | DefiLlama `methodology` fields [D1] | M6, M13 |
| DT-13 | **Classify errors.**<br>- Deterministic (bad XDR, contract trap): fail.<br>- Transient (429, timeout): retry with backoff.<br>- Neither ever becomes a silent zero. | graph-node retry policy [D16]; DefiLlama [D1] | M6 |
| DT-14 | **Keep a fix log: "fix → re-run from ledger X".**<br>- An output is backfillable only if every input can be rebuilt at a past ledger.<br>- Horizon's own fixes needed reingests. | Horizon `/trade_aggregations` slippage reingest from 38115806 [D50] | M11, M12 |
| DT-15 | **Backtests are point-in-time.**<br>- Inputs only as of ledger L.<br>- Pools that later died are included.<br>- LVR is shown next to fees.<br>- Fee share is diluted by our own liquidity.<br>- One out-of-sample check. | Revert `:dilute-fees?` [D41]; in-sample-only frameworks [D40] | M11 |
| DT-16 | **Replay twice, byte-identical.** Run cold, then resumed from the midpoint, to a pinned end-ledger hash plus a state digest. | reth sync-to-hash CI job [D23] | M8, M11 |
| DT-17 | **One schema source.**<br>- Rust types generate the JSON Schema and TS types where a type crosses the boundary.<br>- i64 stroops and i128 amounts are decimal strings in JSON. | JS loses precision above 2^53; `ts-rs`/`schemars` [D54] | M6 |

## 8. Test levels

These levels go from cheap to expensive. Each package uses the levels that fit it.

| Level | What | When | Tools |
|---|---|---|---|
| L0 static | `tsc` strict, lint, `cargo clippy -D warnings`, `cargo fmt --check`, `cargo deny`; schema regeneration with zero diff; SPDX and ticket-id lint | every change | existing `pnpm lint`, cargo |
| L1 unit | decoders (one per operation type and event topic, plus fee-bump, muxed, failed tx, multi-hop, LP fills), readers, `classify` | every change | `node --test`, `cargo test` |
| L2 property | tick/price round-trips, swap ≤ reserves, rounding favours the pool, book invariants after any change sequence, backtest reads never pass ledger t | every change (bounded); larger counts before milestone sign-off | `fast-check`, `proptest` (new dependencies: contract line plus the user's approval) |
| L3 differential | maths vs the venue's on-chain quote (DT-01); `sdx` vs Horizon (`/order_book`, `/trade_aggregations`; `/paths` on properties only); TS vs Rust vectors; old vs new (DT-08); state vs archive (DT-06) | every change on recorded fixtures | replay fixtures |
| L4 replay / golden | content-addressed fixtures with manifests; curated ranges (one per LedgerCloseMeta version, protocol upgrades, YieldBlox, Blend liquidations, CL tick crossings); golden incident suite (RK-10); replay twice (DT-16) | every change on small ranges; long ranges at milestone wrap-up | `scripts/check.sh` |
| L5 full-run reconciliation | DT-10 checks over a whole index or fleet capture | each index build or fleet capture | scripts |
| L6 live canary | latest N ledgers vs Horizon, RPC and venue quotes; lag; `detect-gaps` | Part 2, scheduled, alert-only, never auto-fix | — |

Default tests are offline. A test that needs the network is a capture script, not a test.

## 9. Repository and change rules

- **Layout:** set by MILESTONES M1 and `MIGRATION.md`.
  - Kit-level tickets use `LLR-NNN`; this changes if the name changes.
  - Moved projects keep their `LRL-`, `DLA-`, `CLP-` and `SDX-` ids.
- **Ticket folder:** `work/<ticket>/` holds `CONTRACT.md`, `CAPTURES.md`, `tests.lock`, `red.log`, the three reviews, `EVIDENCE.md` and the logs. It is the audit trail; keep it.
- **Method:** `docs/METHOD.md` is the single description of every flag, threshold, bound and venue rule, with a version. `docs/METHOD-CHANGELOG.md` records each change with its date, ticket, golden-suite result and the user's approval.
- **Git:** **open decision for the user.** Until it is decided:
  - agents never commit or push (hook);
  - writing agents run one at a time, because worktrees need git.
  
  If git is approved, parallel writers get one worktree each, on disjoint directories (M2, M3 and M4 can then run side by side).
- **Dependencies:** a new dependency needs a contract line. The Safety reviewer checks its licence (G-LICENCE) and advisories. The user approves the install (hook).
- **Network etiquette** (carried over from the four projects):
  - at most about 2 requests/s per host, and ≥ 600 ms between Horizon requests;
  - at most 4 concurrent lake or archive downloads;
  - record one pool at a time;
  - never pay an x402 endpoint.
- **Upstream and rival code** (DefiLlama, Damper, Keel and others) is read through `gh api …/contents` at a recorded commit. It is never cloned or run (hook).
- **SPDX header** on every source file. No TODO without a ticket id.

## 10. Enforcement (what is hard, what is prose)

These are installed in `.claude/settings.json` and `.claude/hooks/`. They are active when Claude Code is opened in this folder.

| Rule | How it is enforced |
|---|---|
| No edits to `.claude/**`, `CLAUDE.md`, `AGENTS.md`, `ENGINEERING.md`, `docs/GATES.md` | `PreToolUse` hook on Edit/Write (`guard-edit.sh`); the user changes these by hand |
| No hand edits to recorded data: `fixtures/**`, `*.provenance.json`, `golden/**`, `web/src/data/*.json` | same hook; scripts write them through Bash |
| No edits to files listed in any `work/*/tests.lock` | same hook |
| No commit, tag or push; no GitHub writes; no publishing | `permissions.deny` plus the Bash hook (`guard-bash.sh`) |
| No new dependencies (`pnpm add`, `npm install <pkg>`, `cargo add`, `cargo install`, `npx -y`) | Bash hook; the user installs |
| No cloning of DefiLlama or rival repos | Bash hook |
| Stellar CLI writes only with an explicit `--network testnet` (or local/futurenet); no transaction submission | Bash hook |
| Test and check commands piped without `pipefail` | Bash hook |
| Read-only RPC allowlist | code (`READ_ONLY_RPC` in the fetcher); the Safety reviewer checks every change to it |
| Reviewers cannot edit | their agent files list no Edit/Write tool |
| Roles cannot spawn agents | no agent file lists the `Agent` tool |
| Everything else in this file | prose, checked by reviewers and the user |

The hooks were tested on 2026-11-28 with sample commands and paths. Normal reads, builds, `pnpm install` from the lockfile and testnet CLI calls are allowed. All the rows above are denied.

## 11. Parallelism and cost

- **Run in parallel:**
  - reviewers, searches, captures of unrelated pools (within rate limits) and evidence collection;
  - M12 alongside M8 to M10 once M7 lands, if git and worktrees exist.
- **Run in sequence:**
  - anything touching the same files;
  - `classify` and METHOD;
  - the fetcher and the read-only allowlist;
  - every Tier A writer step.
- **Agents per ticket:** at most 3-5. Multi-agent work costs about 15x the tokens of a chat [S7]; spend that on independent review, not on more writers.
- **Model tiers:**
  - Opus for the Method owner, Test author, Tier A Implementer and both reviewers;
  - Sonnet for the Capture runner, Verifier, Claims auditor and Tier B/C implementation.
- **Workflows:** large fan-outs, such as a full-fleet capture review or a milestone adversarial pass, use the Workflow tool only when the user asks for it.

## 12. Anti-patterns (forbidden)

| Anti-pattern | Control |
|---|---|
| Implementer grades or closes its own ticket | Only the user sets DONE; reviewers get fresh context |
| Editing, skipping or weakening tests to go green | `tests.lock` plus hook |
| Hand-editing a fixture, provenance file, golden output or demo JSON | Hook; capture scripts only |
| Filling a failed capture with a guess, or storing a zero for missing data | RK-13, DT-13; reviewers |
| Changing a threshold "to make the flag look right" | RK-11: method version, changelog, golden suite, user approval |
| Pricing a venue with maths not checked against its own quote | DT-01 |
| Special-casing known pools, ledgers or assets | Property tests, golden suite, clean set |
| "All tests pass" without a fresh, full, unpiped run | `EVIDENCE.md`; `pipefail` hook |
| Working around a closed gate or a paid API | `BLOCKED(<reason>)` is accepted |
| Agents editing their own rules | Hook |
| Commit, push, publish, post, install, mainnet write | Deny rules plus hook; G-VALUE, G-OUTREACH |
| Parallel writers on shared files | One writer per file set |
| Spawning many agents "to be thorough" | 3-5 per ticket |
| Reviewer given the writer's narrative | Reviewer prompt holds only the diff, contract and METHOD |
| Fixing style findings | Correctness and safety only |
| Unrequested features | Files-in-scope list; ideas go to TASKS.md |
| Persona prompts as a control | Checklists, rules RK/DT, hooks |
| Trusting a green result without asking what it cannot catch | Mandatory line in every contract and report |

## Appendix A: `CONTRACT.md` template

```markdown
# <TICKET>: <title>
Tier: A | B | C        Milestone: M<n>        Date: <yyyy-mm-dd>
Approved by the user: <date or "pending">
METHOD version: <before> -> <after, or "unchanged">

## Goal
One paragraph.

## Acceptance criteria
- [ ] ... (from MILESTONES / TASKS, each checkable by a command or test)

## Files in scope
- path/... (anything else is out of scope)

## Method and spec changes first
- METHOD.md / SPEC sections touched, or "none"

## Gates touched
- Read-only mainnet / G-VALUE / G-NOVELTY / G-OUTREACH / G-LICENCE / G-SECRETS: how this ticket stays inside each

## Rules covered (ENGINEERING sections 6-7)
- RK-nn / DT-nn: how

## Captures needed
- venue / pool / ledger or range / script -> fixture path

## Evidence to collect
- command -> expected result

## What these checks cannot catch
- ...

## Out of scope
- ...
```

## Appendix B: `EVIDENCE.md` template

```markdown
# Evidence: <TICKET>
Tree hash: <git rev, or sha256 over tracked files>     Last edit: <time>     Verifier run: <time>

| # | Command (set -o pipefail) | Exit | Start | Log |
|---|---|---|---|---|
| 1 | bash scripts/check.sh | 0 | ... | work/<ticket>/logs/check.log |
| 2 | sha256sum -c work/<ticket>/tests.lock | 0 | ... | ... |
| 3 | replay cold vs resumed: sha256 of outputs | 0 | ... | ... |
| 4 | golden incident suite (flags, first-flag ledger, false positives on clean set) | 0 | ... | ... |

## Red run (before implementation)
Which tests failed and why (must match the contract).

## Not run, and why
- ...

## What a green result here does not establish
- ...
```

## Appendix C: provenance block (every output, every fixture manifest)

```json
{
  "schema": "llr.provenance.v1",
  "method_version": "x.y.z",
  "network_passphrase": "Public Global Stellar Network ; September 2015",
  "source": { "kind": "rpc | horizon | lake | archive | fixture", "endpoint": "..." },
  "ledger_range": { "from": 0, "to": 0, "to_hash": "..." },
  "captured_at": "ISO-8601",
  "inputs_sha256": ["..."],
  "code_rev": "git rev or tree sha256",
  "excluded_fields": [{ "field": "generatedAt", "why": "wall clock" }]
}
```

Amounts inside outputs are decimal strings (DT-17). The schema file is created at M6, and the CI presence check at M5 or M6.

## Appendix D: `METHOD-CHANGELOG.md` entry

```markdown
## <version> — <yyyy-mm-dd> — <TICKET>
Change: one line (e.g. "flag rule now two-sided, RK-01").
Why: evidence or incident.
Golden suite: before -> after (flags, first-flag ledger, false positives on clean set).
Reports affected: fleet re-run needed from ledger <X> (DT-14) | none.
Approved by the user: <date>.
```
