import { Dependencies, FetchOptions, SimpleAdapter } from "../../adapters/types";
import { CHAIN } from "../../helpers/chains";
import { queryDuneSql } from "../../helpers/dune";
import coreAssets from "../../helpers/coreAssets.json";

// SushiSwap V3 (concentrated liquidity) on Stellar/Soroban.
// Factory from Sushi's own SDK config: SUSHISWAP_V3_FACTORY_ADDRESS in
// https://github.com/sushi-labs/sushi/blob/master/src/stellar/config/simple-constants.ts
const FACTORY = "CD3KRKGDRVWPXVB3VXLUMQKMX6XZ6Q2H334IVZD4XXNAMKSRVQL5GLYF";
const FACTORY_FIRST_DAY = "2026-03-03"; // first pool_created event

// Count one side per swap: the dollar leg, then euro, then XLM. Pools with none of them are skipped.
const CORE_PREFERENCE = [coreAssets.stellar.USDC, coreAssets.stellar.EURC, coreAssets.stellar.XLM];

const fetch = async (options: FetchOptions) => {
  const dailyVolume = options.createBalances();

  // Pools: `pool_created` events of the factory, body {fee, pool_address, sender, tick_spacing, token0, token1}.
  // Swaps: pool events with the single topic Symbol("swap"), body {amount0, amount1, liquidity, recipient, sender,
  // sqrt_price_x96, tick}; amounts are signed from the pool's side (positive = paid in), as in Uniswap V3, so the
  // absolute value of either amount is that leg of the swap.
  // stellar.history_contract_events stores some events twice (with and without operation_id), so events are
  // deduplicated on their XDR within each transaction (same approach as dexs/soroswap).
  const query = `
    WITH pools AS (
      SELECT DISTINCT
        regexp_extract(data_decoded, '"pool_address"\\},"val":\\{"address":"([A-Z0-9]+)"\\}', 1) AS pool,
        regexp_extract(data_decoded, '"token0"\\},"val":\\{"address":"([A-Z0-9]+)"\\}', 1) AS token0,
        regexp_extract(data_decoded, '"token1"\\},"val":\\{"address":"([A-Z0-9]+)"\\}', 1) AS token1
      FROM stellar.history_contract_events
      WHERE contract_id = '${FACTORY}'
        AND closed_at_date BETWEEN DATE '${FACTORY_FIRST_DAY}' AND DATE '${options.dateString}'
        AND type_string = 'ContractEventTypeContract'
        AND successful = true
        AND topics_decoded LIKE '%"symbol":"pool_created"%'
    ),
    events AS (
      SELECT DISTINCT transaction_hash, contract_id, contract_event_xdr, data_decoded
      FROM stellar.history_contract_events
      WHERE closed_at_date = DATE '${options.dateString}'
        AND contract_id IN (SELECT pool FROM pools)
        AND type_string = 'ContractEventTypeContract'
        AND successful = true
        AND in_successful_contract_call = true
        AND topics_decoded LIKE '%"symbol":"swap"%'
    ),
    swaps AS (
      SELECT
        contract_id AS pool,
        ABS(TRY_CAST(regexp_extract(data_decoded, '"amount0"\\},"val":\\{"i128":"(-?[0-9]+)"\\}', 1) AS DECIMAL(38,0))) AS amount0,
        ABS(TRY_CAST(regexp_extract(data_decoded, '"amount1"\\},"val":\\{"i128":"(-?[0-9]+)"\\}', 1) AS DECIMAL(38,0))) AS amount1
      FROM events
    )
    SELECT p.token0, p.token1, CAST(SUM(s.amount0) AS VARCHAR) AS amount0, CAST(SUM(s.amount1) AS VARCHAR) AS amount1, COUNT(*) AS swaps,
      COUNT_IF(s.amount0 IS NULL OR s.amount1 IS NULL) AS undecoded
    FROM swaps s
    JOIN pools p ON s.pool = p.pool
    GROUP BY 1, 2
  `;

  const rows: { token0: string; token1: string; amount0: string; amount1: string; swaps: number; undecoded: number }[] = await queryDuneSql(options, query);

  for (const row of rows) {
    if (Number(row.undecoded) > 0) throw new Error(`sushi-stellar: ${row.undecoded} swap events could not be decoded for ${row.token0}/${row.token1}`);
    const token = CORE_PREFERENCE.find((c) => c === row.token0 || c === row.token1);
    if (!token) continue;
    dailyVolume.add(token, token === row.token0 ? row.amount0 : row.amount1);
  }

  return { dailyVolume };
};

const adapter: SimpleAdapter = {
  version: 1,
  fetch,
  chains: [CHAIN.STELLAR],
  start: FACTORY_FIRST_DAY,
  dependencies: [Dependencies.DUNE],
  isExpensiveAdapter: true,
  methodology: {
    Volume:
      "Sum of every swap in SushiSwap V3 pools created by the Sushi Stellar factory, counting one side per swap: the USDC, EURC or XLM side, read from raw Stellar contract events. Swaps in pools holding none of these tokens are not counted.",
  },
};

export default adapter;
