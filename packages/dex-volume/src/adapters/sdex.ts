// SPDX-License-Identifier: Apache-2.0
// Stellar DEX (SDEX) order-book volume. Listing slug on DefiLlama: stellar-dex (TVL only on 2026-11-03).
import { CHAIN_STELLAR, type SimpleAdapter } from "../harness/types.ts";
import { classicVolume } from "./classicTrades.ts";

export const sdex: SimpleAdapter = {
  slug: "stellar-dex",
  version: 2,
  pullHourly: true,
  chains: [CHAIN_STELLAR],
  // Public Horizon keeps a rolling ~410-day history: on 2026-11-03 its oldest ledger was 58983841, closed
  // 2025-09-18T10:47:27Z (older ledgers return 410 Gone). The protocol itself is older. See SPEC.md §4, DLA-016.
  start: "2025-09-19",
  fetch: (options, ctx) => classicVolume(options, ctx, "orderbook"),
  methodology: {
    Volume:
      "Sum of every order-book trade on the Stellar DEX (offers crossed by manage-offer and path-payment operations), counting one side per trade: the USDC, EURC or XLM leg. Trades between two other assets, and trades where the issuer of one of the traded assets is a party (issuance or redemption), are not counted. Liquidity-pool trades are excluded (listed separately as Stellar AMM).",
  },
  sources: ["Horizon /trades?trade_type=orderbook (paged by ledger cursor)", "Horizon /ledgers/{seq} (window -> ledger range)"],
};
