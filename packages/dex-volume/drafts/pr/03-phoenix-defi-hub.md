# PR draft: Phoenix DeFi Hub (Stellar) DEX volume

**Status: draft, not posted. The Dune SQL has not been run (no Dune access). Volume is very small; consider whether this PR is worth a maintainer's time (see "Should this be opened?").**

Title: `phoenix-defi-hub: track Phoenix (Stellar) AMM volume from raw contract events`

---

Adds `dexs/phoenix-defi-hub/index.ts` for the existing **Phoenix DeFi Hub** listing on Stellar (TVL-only today). Not the Solana `dexs/phoenix` adapter: different protocol, different chain; a separate folder name avoids the clash.

- Website: https://www.phoenix-hub.io
- X: (user to fill in; not verified by us)
- Docs / addresses: factory `CB4SVAWJA6TSRNOJZ7W2AWFW46D5VR4ZMFZKDIKXEINZCZEGZCJZCKMI` is `FACTORY_ADDRESS` in https://github.com/Phoenix-Protocol-Group/phoenix-contracts/blob/main/scripts/upgrade_mainnet.sh
- Server-side follow-up after merge: `dimensions: { dexs: "phoenix-defi-hub" }`.

## Methodology

- Pools: factory events with String topics `("create", "liquidity_pool")`, body = pool address. 14 pools on 2026-11-03.
- Swaps: each swap emits one event per field with String topics `("swap", <field>)`: `sender, sell_token, offer_amount, actual received amount, buy_token, return_amount, spread_amount, referral_fee_amount` (`contracts/pool/src/contract.rs`; same order seen on mainnet).
- Dune's `history_contract_events` has no event index, so fields are joined per (transaction, pool). When one transaction sells both tokens of the same pool, the swaps cannot be split; those transactions are left out and logged.
- Volume: one side per swap, the USDC, EURC or XLM side (preferring USDC): the amount offered when that token was sold, the amount paid out when it was bought (net of the pool fee, so slightly below gross on that side).

## Pre-answered review questions

- **Zero days?** Yes, likely. 0 swaps in 2026-11-02 12:00-13:00 UTC; 5 swaps worth $12.67 (USDC/EURC side) in 2026-11-03 15:00-17:00 UTC (local harness on RPC events). TVL is about $47k (protocols API, 2026-11-03).
- **Related listings / open PRs?** None for the Stellar hub in dimension-adapters. `dexs/phoenix` and `dexs/phoenix-trade` are Solana.
- **Fees?** Not tracked here.

## Should this be opened?

Upstream asks to list only real activity. Tens of dollars a day is real but tiny. Option: hold this PR and open it with a fees adapter, or skip it. User decision.

## Before opening

Same three steps as `02-sushi-stellar.md`.
