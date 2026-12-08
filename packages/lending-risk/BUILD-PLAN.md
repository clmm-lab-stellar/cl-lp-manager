# BUILD-PLAN — lending-risk-lab

Milestones with acceptance criteria. Estimates `[E]` are rough.

## M1 — Read-only per-pool scanner (DONE 2026-11-03)
First working version: discover pools, read reserves + oracle config, measure SDEX depth behind each
feed, flag manipulable reserves, emit report.json + report.md, reproducible from fixtures, with a CLI
and the YieldBlox backtest. LRL-001…014.
- **Acceptance:** `pnpm check` green; live scan enumerates all pools and reads real reserve/oracle
  state; replay reproduces a report with 0 live requests; the 2026-02-22 YieldBlox config is flagged by
  the same code the live scan uses. **Met.**

## M2 — Depth that matches the feed (PARTLY DONE 2026-11-08) [E: 1–1.5 wk]
Add AMM depth behind each feed so cost-to-move reflects what Reflector actually weighs (SDEX trades +
Aqua CP/stable/concentrated + Sushi V3 + classic pools, volume-weighted per window). LRL-015.
- **Acceptance:** cost-to-move for an AMM-heavy asset rises above the SDEX-only lower bound and is
  validated against a hand-computed pool case; the lower-bound caveat narrows to "excludes the feed's
  window", not "excludes AMM".
- **2026-11-08:** classic + Aquarius constant-product venues done and validated (USTRY +50%: $260k SDEX
  → $508k with AMMs; maths = pool's own quote to 0.38 stroop). Stable/concentrated/Sushi remain (LRL-022).

## M3 — Full fleet + historical fidelity (fleet PARTLY DONE 2026-11-08: 8 discovered pools; LRL-023 for the rest) [E: 0.5–1 wk]
Capture all ~30 pools; summarise any flagged reserve on an active pool. Reconstruct USTRY's incident
`c_factor` from the `set_reserve` history to remove the one estimate in the backtest. LRL-016, LRL-017.
- **Acceptance:** a committed full-fleet report; the backtest fixture carries the on-chain Feb c_factor
  with its source, not an estimate.

## M4 — Forks + corroboration [E: as they land]
Add Templar/Precept fork pools once an official mainnet market exists (handle its proxy oracle's
low-middle median). Add a Reflector `prices()` sampling as a clearly-labelled coincident signal.
LRL-018, LRL-019.
- **Acceptance:** a Precept market, if live, is scanned with its multi-source median correctly read as
  `crossSourceMedian: true`; the `prices()` signal is labelled coincident, never scored.

## Follow-on (out of this project's first version; separate brief)
The audited **guarded SEP-40 adapter** (median of ≥2 providers, liquidity floor, circuit breaker) is the
C7/F6 second deliverable. safe-oracle and Oracle Shield already occupy that space (PRIOR-ART); if built,
it is a separate project that *consumes* this scanner's output, not part of M1–M4.

## MVP surface (DONE 2026-11-08)
`pnpm demo:data` + `web/` dashboard + DEMO.md / PITCH.md / DEPLOY.md (LRL-021). See MVP-PLAN.md.
