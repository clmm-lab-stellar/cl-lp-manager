# Demo: defillama-adapters (DLA)

<!-- SPDX-License-Identifier: Apache-2.0 -->

Checked 2026-11-08 on Node 24, pnpm 10.22.0, Linux, Chrome. Every number on screen comes from a committed fixture (recorded mainnet capture) or, on the live-sample page only, from a read the viewer triggers.

## 1. Run it from a clean checkout

```sh
cd projects/defillama-adapters
pnpm install --frozen-lockfile
pnpm check                      # lint + typecheck + 50 offline tests (about 25 s)
pnpm demo:data                  # fixtures -> web/src/data/demo.json (offline, deterministic)
cd web
pnpm install --frozen-lockfile
pnpm build                      # strict typecheck + static build -> web/dist/
pnpm preview                    # http://localhost:4173
```

No network is needed for any of that. The only network call the dashboard can make is on the "Live sample" page, when the viewer presses "Read now" (two GET requests to `horizon.stellar.org`).

Optional, to show the harness itself in a terminal (offline, from the project root):

```sh
node src/cli.ts list
node src/cli.ts run stellar-dex --start 2026-11-07T12:00:00Z --end 2026-11-07T13:00:00Z --offline --cache fixtures/hour-2026-11-07T12/http
```

Optional, live (read-only, about 2 minutes, works until about 2026-11-10 because of the pool snapshot, see DLA-025):

```sh
node src/cli.ts run sushi-stellar --start 2026-11-07T12:00:00Z --end 2026-11-07T13:00:00Z --interval-ms 1100
```

## 2. Investor script (3 to 5 minutes)

**0:00 Overview, top of page.** "DefiLlama shows TVL for the Stellar DEX, Stellar AMM, Sushi Stellar and Phoenix, but no trading volume for any of them. This project measures that volume the way a DefiLlama adapter would." Point at the four badges: mainnet read-only, unaudited, drafts not posted, Dune SQL not run. "Those are the honest limits; they stay on every page."

**0:30 Hero figure.** "Before trusting any volume number we checked the pipeline. Over 24 hours of XLM/USDC trades, our trade paging gives exactly what Horizon's own aggregation gives: 46,640 trades, 0.00% difference." Say plainly: "Both sides come from Horizon, so this proves our paging is complete, not that the number is right. Against Stellar Expert we are 1.21% lower on trades and 6.92% lower on USDC volume, and we cannot yet explain that (DLA-017)." Hover the chip: recorded capture, ledger 65,291,612, 2026-11-03.

**1:00 Volume by venue.** The 2026-11-07 12:00-13:00 UTC window is selected: Stellar DEX $20,471, Stellar AMM $5,471, Sushi Stellar $1,803, Phoenix $5.61 for that hour. Click "Table" in the chart frame to show the same figures with the counted USDC/EURC/XLM legs. Then click the "2026-11-07, full UTC day" window: Sushi $22,433 and Phoenix $62.39 for a whole day; the note says why the classic venues were not captured for a full day (request cost).

**1:45 Every recorded window.** Scroll to the table. "Four capture sets, each replayed offline by the test suite. Counted versus total trades is shown for every row: in the 2026-11-07 AMM hour only 43,699 of 93,776 pool trades had a USDC, EURC or XLM leg."

**2:15 What is not volume.** "In one hour on 2026-11-02 a naive count would have reported $3.29M on the SDEX. $3.26M of that was the USDC issuer account trading USDC 1:1 against USDCAllow, an asset issued by a different account; what USDCAllow is, we have not verified. The adapters exclude trades where an issuer is a party." Point at the two tiles.

**2:45 Checks and open gaps.** Read the five rows: one exact match, the Stellar Expert gap (unexplained, ticket DLA-017), the pool-discovery fallback (Stellar Expert went behind HTTP 402 today), Dune SQL never run, StellarBroker skipped.

**3:15 Live sample.** Open "Live sample", press "Read now". Two read-only requests to public Horizon; the table shows the latest 200 order-book and 200 pool trades counted with the same rules, with a "Live read" chip, the ledger and the time. "Same classifier, checked equal to the adapters on 42,800 recorded trades. No USD here on purpose: there is no live price source in the browser."

**3:45 Adapters and drafts.** Open "Adapters and drafts". Each adapter shows its source and its upstream draft status: the two Horizon drafts run on our fixtures and match; the two Dune drafts are marked "SQL never run". Open `drafts/pr/01-stellar-dex-and-amm.md` to show the PR text is ready for the team to post. "Nothing has been submitted; that is the user's call."

**4:15 Close.** "What it needs to launch: someone with a Dune account to validate two queries, the team to open the PRs, and a static host for this page."

## 3. If something goes wrong during the demo

- Live sample shows "The live read failed": Horizon is unreachable or rate-limited. The page says nothing was updated; skip that step, everything else is offline.
- Theme: the toggle in the header switches system, light and dark.
