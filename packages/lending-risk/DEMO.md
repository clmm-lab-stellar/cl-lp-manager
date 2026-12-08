<!-- SPDX-License-Identifier: Apache-2.0 -->
# DEMO: lending-risk-lab

Everything below runs offline from committed captures. No keys, no accounts, no network needed for the
dashboard. Figures quoted here were read from `web/src/data/demo.json` on 2026-11-08 (recorded mainnet
capture, ledger 65,367,757) and the backtest fixture (2026-02-22 reconstruction).

## 1. Run it from a clean checkout

Requirements: Node ≥ 22.18 (checked with 24.18.0), pnpm 10.22.0. Chrome only if you want screenshots.

```bash
cd projects/lending-risk-lab
pnpm install --frozen-lockfile        # scanner deps (@stellar/stellar-sdk, typescript)
pnpm check                            # lint + typecheck + 29 offline tests

pnpm demo:data                        # replay fixtures/mainnet + backtest -> web/src/data/demo.json, out/report.{json,md}
pnpm --dir web install --frozen-lockfile
pnpm --dir web build                  # tsc --noEmit + vite build -> web/dist/
pnpm --dir web preview                # serves web/dist at http://localhost:4173
```

`pnpm web:build` runs the three data and build steps in one go. `web/dist/` is a static site: any static
file server works (`python3 -m http.server -d web/dist 8080`). It uses hash routes, so no server rewrites
are needed.

Optional, network (read-only, rate-limited to about 2 requests per second per host):

```bash
pnpm scan --mode live --out-json out/live.json --out-md out/live.md   # fresh scan of the discovered pools
pnpm capture --fixtures fixtures/mainnet                              # re-record fixtures (about 3 minutes)
node scripts/amm-validation.ts --mode record                          # re-record the Aquarius cross-check
```

A fresh capture changes the numbers below. Re-run `pnpm demo:data` and the dashboard follows.

## 2. Investor demo script (about 4 minutes)

**0:00 Landing page (Fleet).** Open `http://localhost:4173/`.
- Point at the header: MAINNET READ-ONLY, UNAUDITED, G-VALUE CLOSED. "It never signs anything; it
  reads public chain state."
- Right-hand panel: **Under $7.93**. "Reports say the USTRY book held fewer than 5 USTRY of asks. Even
  if all of that sat right at the +50% target price, clearing it costs under $7.93 - an upper bound,
  not a measurement. About $10.86M was borrowed in the incident." The chip says Estimate, dated
  2026-02-22, no ledger: no ledger holds that book, so we do not pin one.

**0:40 The fleet today.** Scroll to the four tiles.
- "8 pools, 29 reserves, read at ledger 65,367,757 on 2026-11-08. **0 reserves flagged.** Only **1 of
  8** pools is accepting new borrows; the rest are on ice or frozen." Every tile carries its capture chip.
- Read the grey notice out loud: each cost is an estimate of moving every modelled venue, not a floor on
  manipulating the oracle (the feed may weight one venue heavily); discovery covers 8 pools, because the public
  event index now charges (HTTP 402).

**1:20 Risk map.** The chart below.
- "Each dot is a collateral reserve: across, what it costs to push the price 50%; up, what you could
  borrow against it. The dashed line is 1x. The orange dot top-left is the YieldBlox reconstruction:
  cheap and huge. Today's mainnet dots sit to the right of the $1,000 line."
- Hover **EURC in Fixed**: about $247k to move, about $117M borrowable, ratio 474x, hollow because the
  pool is on ice. "Big ratio, but not cheap or thin, and the pool cannot lend right now: no flag. That
  is the rule working, not a gap." Click Table to show the same data as rows.

**2:00 Pool → reserve → oracle → venues.** Click the **YieldBlox** row in the Pools table (the v2 pool; the
v1 one is labelled "YieldBlox (v1)"), then USTRY in the reserves table.
- Oracle panel: Blend aggregator, **1 upstream source, no cross-source median**, max_age 900 s. (On the
  five v1 pools the median shows as Unknown: the tool does not read those oracle builds yet, LRL-024.)
- Venue bar: pushing USTRY +50% today costs **$508,020**: **$260,126** on the SDEX, **$247,891** in the
  Aquarius constant-product pool, **$3.73** in classic AMM pools. "Adding the AMM pools roughly doubles
  the order-book figure for moving all of these venues together. Whether the real feed would be cheaper
  to move through one venue is not modelled." Switch to Table: all 3 USTRY venues are modelled. To show
  an unmodelled pool, open **EURC** or **PYUSD** in YieldBlox instead: each lists 3 Aquarius pools as
  "not modelled", never priced.
- Flag checks: no median and single source raised, cheap/thin clear, so not flagged.

**3:00 Backtest.** Left nav → Backtest.
- Hero tile: cost **under $7.93** (upper bound), value borrowed **about $10.86M**, ratio **over 1,369,000x**
  (a lower bound). No ask ladder is invented; the only cited fact is "fewer than 5 USTRY".
- Two decision tables side by side: as configured on 2026-02-22 the verdict is **Manipulable**; the same
  thin market with 3 sources, a median and max_dev 10 is **Not flagged**. "Same function the live scan
  runs, asserted in the test suite every run."
- Reconstructed inputs: the three rows marked [E] are the estimates (collateral factor, the 5 USTRY depth bound, the borrowed-value proxy), with their basis.

**3:40 Method and limits.** Left nav → Method and limits.
- Venue coverage table: 3 venues counted, 5 things not modelled, each with a ticket.
- AMM cross-check tiles: our maths predicted **186,493.8682 USTRY**, the pool contract quoted the same,
  difference **0.38 stroops**. "We validate our maths against the pool itself."
- Close: "What it needs next: fleet-wide pool discovery from an archive index, the remaining AMM types,
  hosting and an audit of the method."

## 3. What not to say

- Do not call it the first or only tool of its kind (G-NOVELTY; see PRIOR-ART.md).
- Do not say it "prevents" exploits: it flags configurations to investigate; costs are estimates of
  moving the modelled venues, not floors on an oracle attack.
- Do not present the under-$7.93 cost, the $10.86M or the ratio as measured on-chain: they come from a
  reconstruction with three estimated inputs and no ledger snapshot.
- Do not call the dashboard live: it shows a recorded capture, dated on every chip.
