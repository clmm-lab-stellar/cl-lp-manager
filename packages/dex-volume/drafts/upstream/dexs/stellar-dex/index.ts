import { FetchOptions, SimpleAdapter } from "../../adapters/types";
import { CHAIN } from "../../helpers/chains";
import { getClassicTradeVolume } from "../../helpers/stellar";

// Stellar DEX (SDEX): the order book built into the Stellar protocol. Every crossed offer is one Horizon trade
// with trade_type=orderbook (manage-offer and path-payment operations).
// Docs: https://developers.stellar.org/docs/learn/fundamentals/liquidity-on-stellar-sdex-liquidity-pools
const fetch = async (options: FetchOptions) => {
  const dailyVolume = await getClassicTradeVolume(options, "orderbook");
  return { dailyVolume };
};

const adapter: SimpleAdapter = {
  version: 2,
  pullHourly: true,
  fetch,
  chains: [CHAIN.STELLAR],
  // horizon.stellar.org keeps a rolling ~410-day history (oldest ledger on 2026-11-03: 58983841, closed
  // 2025-09-18T10:47:27Z; older ledgers return 410 Gone). Earlier days need another source; see PR notes.
  start: "2025-09-19",
  methodology: {
    Volume:
      "Sum of every order-book trade on the Stellar DEX, counting one side per trade: the USDC, EURC or XLM side. Trades between two other assets, and trades where the issuer of one of the traded assets is a party (issuance or redemption), are not counted. Liquidity-pool trades are excluded; they are listed as Stellar AMM.",
  },
};

export default adapter;
