// SPDX-License-Identifier: Apache-2.0
// Sushi Stellar (SushiSwap V3 concentrated liquidity on Soroban). Only the factory address is shared:
// dex-volume and cl-backtest decode the factory and swap events differently (README.md, "Not merged").
//   [S: sushi-labs/sushi src/stellar/config/simple-constants.ts SUSHISWAP_V3_FACTORY_ADDRESS, MIT, read 2026-11-03;
//    also DefiLlama projects/sushi-stellar/index.js FACTORY, read 2026-11-03]

/** Sushi Stellar V3 factory (mainnet). Its `pool_created` events list every Sushi pool. */
export const SUSHI_FACTORY = "CD3KRKGDRVWPXVB3VXLUMQKMX6XZ6Q2H334IVZD4XXNAMKSRVQL5GLYF";
