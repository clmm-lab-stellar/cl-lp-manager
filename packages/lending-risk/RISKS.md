# RISKS — lending-risk-lab

## Gates touched

- **G-NOVELTY** — open/respected. No "first/novel" claim is made; `PRIOR-ART.md` records the search and
  the Class-3 (narrowed) verdict. README and docs say "overlapping tools exist".
- **G-OUTREACH** — respected. No contact with Blend/Script3/Stenion/Keel authors; any such text would go
  in `drafts/` for the user. None drafted.
- **G-SECRETS** — respected. No keys anywhere; the tool never signs. Simulation source is a public
  account not controlled by us.
- **G-VALUE / G-LEGAL** — not engaged (read-only, no deployment, no custody).

## Methodology risks (the honest limits of a flag)

1. **Cost-to-move is a sum over the modelled venues, not a floor on an oracle attack** (updated 2026-11-08). The live Reflector feed volume-weights SDEX
   trades **and** AMM reserves over a 1-minute window. Since LRL-015 the cost sums the SDEX book, classic
   constant-product pools and Aquarius constant-product pools for the direct pair. Still excluded:
   Aquarius stable and concentrated pools, Sushi V3, Soroswap, multi-hop routes and the window
   (LRL-022). A reserve flagged `CHEAP_TO_MOVE` might be defended by depth we do not count → **false
   positive risk**; every cost is tagged `[E]` lower-bound and a flag is "investigate", not "proven".
   The combined model assumes arbitrage links the venues (pushing the feed means pushing every linked
   venue); a feed that weighs one venue heavily could be moved more cheaply than the sum, so the figure is NOT a lower bound on
   manipulating the oracle; it is a lower bound only on moving every modelled venue. The 2026-02-22
   incident moved the feed through the SDEX alone. Unmodelled pools (above) push the other way.
   UI, PITCH and DEMO word it this way since the 2026-11-08 audit.
2. **Order books are spoofable.** Depth can be walls that are never hit, inflating measured depth and
   hiding a thin market → **false negative risk**. Stenion rejected order-book depth as a *scoring* axis
   for exactly this. We report it as a labelled estimate, not a score.
3. **Volume-weighting window ignored.** Holding a moved price across ≥2 feed rounds costs more than one
   trade; our single-shot cost understates a sustained attack's cost but overstates how easy a one-tick
   print is. Both directions are noted.
4. **`borrowableAgainstUsd` is a pool-level proxy** (free liquidity in other reserves), not a
   position-level bound on what one attacker could extract; it ignores `max_positions`, supply caps on
   the collateral, and the attacker's own capital. It sizes the prize, roughly.
5. **The deviation check is modelled structurally.** The YieldBlox `max_dev` was armed (10) yet defeated
   by a 2-round consecutive-window comparison; our `DEVIATION_UNBOUNDED` only fires when `max_dev` is
   unset/≥100. The incident is still caught via `NO_CROSS_SOURCE_MEDIAN` + thin/cheap depth. A bound
   that is armed-but-ineffective for other reasons could be missed → noted; the median flag is the
   backstop.

## Data / dependency risks

6. **Pool and oracle storage shapes are read live and can change.** v1 vs v2 detection is by exported
   function set; a new pool build or a new oracle build could break a reader. Mitigation: `functions()`
   classification + `tryCall` fallbacks + per-pool error isolation into `warnings` (one bad pool never
   fails the scan). Unknown oracles get `ORACLE_NOT_LEGIBLE`, not a guess.
7. **Public RPC/Horizon intermittency.** `fetch failed`/timeouts are frequent on free endpoints; the
   `Fetcher` retries with endpoint rotation, but a live full-fleet scan may still drop a pool into
   `warnings`. Record one pool at a time; replay is immune.
8. **stellar.expert events API** is the discovery source; if it rate-limits or changes shape, discovery
   degrades. A caller can always pass an explicit `--pools` list (no discovery).
9. **Pool facts go stale in days** (programme pitfall). The YieldBlox pool read here is post-remediation
   and on-ice; numbers are dated in every output (`generatedAt`, `asOfLedger`). Re-capture before
   quoting.
10. **Backtest uses one estimated parameter.** USTRY's incident-time `c_factor` is not publicly
    recoverable (overwritten by the post-exploit `set_reserve`); the fixture uses the cited ~0.95–0.98
    estimate and says so. The flag does not hinge on its exact value (any `c_factor > 0` makes USTRY
    usable collateral). LRL-016 would recover the real value from the `set_reserve` history.

11. **Discovery is narrowed** (2026-11-08). The stellar.expert events API now answers HTTP 402, so the
    default discovery reads backstop reward zones and Blend-published pools (8 pools). Pools outside a
    reward zone and not named by Blend are **not scanned** → false-negative risk at fleet level.
    LRL-023 needs an archive event source.
12. **Aquarius pool list is an off-chain index.** It is used for discovery only; every reserve and fee is
    re-read on-chain. If the API drops a pool, that pool's depth is missed (lower bound still holds).
13. **v1-era oracles are not read** (LRL-024): five v1 pools get `ORACLE_NOT_LEGIBLE`; their staleness
    and bounds are unknown, shown as unknown in the dashboard, never guessed.
14. **Pool status is display-only.** `borrowingEnabled` marks exposure on on-ice/frozen pools as latent;
    the flag rule itself does not use it, so a flag on a paused pool still appears.

## Absorb / competition risk

15. Stenion could add a depth anchor, or Keel could add Blend pool enumeration, and close this slice.
    The differentiator is the complete per-pool × per-reserve join plus the historical backtest shipped
    as one public artifact. Tracked in PRIOR-ART §D.

## Open questions

- Exact AMM-reserve contribution to each live feed (needs the Aqua/Sushi/classic-pool reserve reads the
  Reflector connector does) — LRL-015.
- Whether any *active* pool today has a flagged reserve: in the 8-pool capture of 2026-11-08 the only
  lending pool (Fixed v2.1) has none; pools outside the discovered set are unknown (LRL-023).
