import { FetchOptions, SimpleAdapter } from "../../adapters/types";
import { CHAIN } from "../../helpers/chains";
import { getClassicTradeVolume } from "../../helpers/stellar";

// Stellar AMM: the constant-product liquidity pools built into the Stellar protocol (CAP-38). Every swap
// against a pool is one Horizon trade with trade_type=liquidity_pool.
// Docs: https://developers.stellar.org/docs/learn/fundamentals/liquidity-on-stellar-sdex-liquidity-pools
const fetch = async (options: FetchOptions) => {
  const dailyVolume = await getClassicTradeVolume(options, "liquidity_pool");
  return { dailyVolume };
};

const adapter: SimpleAdapter = {
  version: 2,
  pullHourly: true,
  fetch,
  chains: [CHAIN.STELLAR],
  start: "2025-09-19",
  methodology: {
    Volume:
      "Sum of every swap against Stellar's built-in liquidity pools, counting one side per swap: the USDC, EURC or XLM side. Swaps between two other assets, and swaps where the issuer of one of the traded assets is a party, are not counted.",
  },
};

export default adapter;
