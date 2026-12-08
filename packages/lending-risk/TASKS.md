# TASKS — lending-risk-lab

Ticket prefix `LRL`. Pick the lowest-numbered `TODO` whose deps are `DONE`. One at a time.

| ID | Title | Deps | Acceptance | Status |
|---|---|---|---|---|
| LRL-001 | Prior-art re-check (VERIFY_PROTOCOL step B) | — | ≥4 GitHub formulations, npm/crates, local registers, web, Blend governance/Script3, Oracle Shield scope; 8 adversarial answers in PRIOR-ART.md; stop only if someone publishes per-pool oracle-manipulability analysis for Stellar | DONE 2026-11-03 — Class 3, narrowed; nearest tools (Stenion, Keel) each do one half; no stop |
| LRL-002 | Read-only HTTP + record/replay fetcher | LRL-001 | `Fetcher` with live/record/replay, rate-limit, retries; refuses non-read RPC; fixture keying; tests | DONE 2026-11-03 |
| LRL-003 | Soroban reader (simulate, ledger entries, wasm spec) | LRL-002 | `SorobanReader`: `call`/`tryCall`, `instance`, `persistent`, `functions`; sdk 17.4 XDR object model; verified live | DONE 2026-11-03 |
| LRL-004 | Pool discovery from factories | LRL-002 | enumerate v1/v2/v2.1 pools from `deploy` events; 30 pools live | DONE 2026-11-03 |
| LRL-005 | Pool read + normalise (v1 storage, v2 getters) | LRL-003 | `PoolSnapshot` with reserves, factors, caps, status, oracle; rate decimals per version; tests | DONE 2026-11-03 |
| LRL-006 | Oracle resolution + classification | LRL-003 | classify aggregator/reflector/other; read base/decimals/max_age/resolution/sources/max_dev | DONE 2026-11-03 |
| LRL-007 | Asset resolution (SAC → classic) | LRL-003 | `name()` → native / CODE:ISSUER / soroban-only; Horizon params | DONE 2026-11-03 |
| LRL-008 | SDEX depth + cost-to-move | LRL-002, LRL-007 | Horizon order book → referencePrice, `costToMoveUp`, ask depth; pure core with tests | DONE 2026-11-03 |
| LRL-009 | Manipulability model (`classify`) | LRL-006, LRL-008 | pure flag rule; manipulable + ratio; shared with backtest; tests | DONE 2026-11-03 |
| LRL-010 | Scan orchestration + Report | LRL-004..009 | `scan()` → Report; per-pool error isolation into warnings | DONE 2026-11-03 |
| LRL-011 | report.json schema + report.md renderer | LRL-010 | JSON Schema; Markdown with disclaimer + lower-bound caveat; render test | DONE 2026-11-03 |
| LRL-012 | `scan` CLI (live/record/replay) | LRL-010 | all flags; writes both outputs; replay deterministic | DONE 2026-11-03 |
| LRL-013 | Mainnet fixtures (record) + replay integration test | LRL-012 | 3 pools captured (YieldBlox V2, Fixed V2, Fixed v2.1); replay reproduces report with 0 live requests | DONE 2026-11-03 |
| LRL-014 | YieldBlox 2026-02-22 backtest | LRL-009 | reconstructed incident config (cited) flagged manipulable by `classify`; counterfactual hardened config not flagged | DONE 2026-11-03 |
| LRL-015 | AMM depth behind the feed (Aquarius/Soroswap/Sushi/classic pools) | LRL-008 | cost-to-move includes AMM-reserve contribution; raises cost from the SDEX-only figure (DONE for classic + Aquarius CP; matching Reflector's volume-weighting is NOT modelled, moved to LRL-022) | DONE 2026-11-08 — classic CP pools (Horizon) + Aquarius CP pools (on-chain reserves) summed with SDEX per venue; maths matches Aquarius `estimate_swap` to 0.38 stroop (recorded); stable/concentrated listed, not counted (LRL-022). Feed volume-weighting still not modelled |
| LRL-016 | Historical reserve-config reconstruction at the incident ledger | LRL-005 | read the post-incident `set_reserve` history to recover USTRY's Feb c_factor; replace the estimate in the backtest fixture | TODO |
| LRL-017 | Full-fleet live capture (all 30 pools) + flagged-pool summary | LRL-013 | fixtures for every pool; summary of any flagged reserve on a live/active pool | DONE 2026-11-08 (narrowed) — 8/8 discovered pools recorded at ledger 65,367,757; 0 flagged; 1 pool lending. Discovery = backstop reward zones + Blend-published pools, because stellar.expert events answer HTTP 402; full factory enumeration moved to LRL-023 |
| LRL-018 | Templar/Precept fork pools once an official mainnet market exists | LRL-005 | add the Precept factory; handle its proxy oracle (low-middle median across sources) | TODO (blocked: no official Precept mainnet market yet — PRIOR-ART) |
| LRL-019 | Reflector `prices()` window check as a corroborating (not scoring) signal | LRL-006 | sample recent rounds to confirm a live deviation, clearly labelled coincident not leading | TODO |
| LRL-020 | Reserve symbols, pool lending state, in-run request memo | LRL-010 | `symbol` per reserve from SAC `name()`; `borrowingEnabled` per pool (on ice/frozen = latent); Fetcher answers repeated keys from memory; schema + tests | DONE 2026-11-08 |
| LRL-021 | MVP demo surface: `pnpm demo:data` + `web/` dashboard + DEMO/PITCH/DEPLOY | LRL-015, LRL-017 | data built from committed fixtures only (replay, 0 live requests); dashboard shows fleet, pool → reserve → oracle → venue split, risk map, backtest, method; builds offline | DONE 2026-11-08 |
| LRL-022 | Remaining AMM venues: Aquarius stable-swap (StableSwap invariant with `A`) and concentrated (tick liquidity), Sushi V3, multi-hop routes | LRL-015 | unmodelled venues priced, validated against each pool's own quote, total rises; caveat narrows | TODO |
| LRL-023 | Full factory enumeration without stellar.expert (archive indexer / Galexie / own event index) | LRL-004 | every pool each factory deployed, recorded with provenance | BLOCKED(stellar.expert events API answered HTTP 402 on 2026-11-08; a paid sign-up is outside agent scope, G-OUTREACH) — needs an archive source |
| LRL-024 | Read v1-era oracle builds (v1 aggregator with block/unblock/config, FxDAO proxy, ReflectorFusion pool oracle) | LRL-006 | sources, staleness, bounds and cross-source median semantics read from each build's source/spec instead of ORACLE_NOT_LEGIBLE; `crossSourceMedian` stops being `null` | TODO (until then it is `null` = unknown, shown as Unknown, flag assumed) |
| LRL-025 | Model the Reflector feed's volume-weighting across venues and confirm cost for a single-venue push | LRL-015, LRL-022 | cost figure becomes a bound on oracle manipulation, not just on moving all modelled venues; wording in UI/PITCH/DEMO tightened accordingly | TODO |

## Cross-project requests
None.
