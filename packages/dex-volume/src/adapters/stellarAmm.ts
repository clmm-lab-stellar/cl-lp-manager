// SPDX-License-Identifier: Apache-2.0
// Stellar AMM: protocol-level constant-product liquidity pools (CAP-38). Listing slug: stellar-amm.
import { CHAIN_STELLAR, type SimpleAdapter } from "../harness/types.ts";
import { classicVolume } from "./classicTrades.ts";

export const stellarAmm: SimpleAdapter = {
  slug: "stellar-amm",
  version: 2,
  pullHourly: true,
  chains: [CHAIN_STELLAR],
  start: "2025-09-19",
  fetch: (options, ctx) => classicVolume(options, ctx, "liquidity_pool"),
  methodology: {
    Volume:
      "Sum of every trade against Stellar's built-in liquidity pools (path payments routed through a pool), counting one side per trade: the USDC, EURC or XLM leg. Trades between two other assets, and trades where the issuer of one of the traded assets is a party (issuance or redemption), are not counted.",
  },
  sources: ["Horizon /trades?trade_type=liquidity_pool (paged by ledger cursor)", "Horizon /ledgers/{seq}"],
};
