import { Dependencies, FetchOptions, SimpleAdapter } from "../../adapters/types";
import { CHAIN } from "../../helpers/chains";
import { queryDuneSql } from "../../helpers/dune";
import coreAssets from "../../helpers/coreAssets.json";

// Phoenix DeFi Hub AMM on Stellar/Soroban (XYK and stable pools).
// Factory: FACTORY_ADDRESS in https://github.com/Phoenix-Protocol-Group/phoenix-contracts/blob/main/scripts/upgrade_mainnet.sh
const FACTORY = "CB4SVAWJA6TSRNOJZ7W2AWFW46D5VR4ZMFZKDIKXEINZCZEGZCJZCKMI";
const FACTORY_FIRST_DAY = "2024-05-07"; // first ("create", "liquidity_pool") event

const CORE_PREFERENCE = [coreAssets.stellar.USDC, coreAssets.stellar.EURC, coreAssets.stellar.XLM];

const fetch = async (options: FetchOptions) => {
  const dailyVolume = options.createBalances();

  // Pools: factory events with String topics ("create", "liquidity_pool") and the pool address as body.
  // A swap emits one event per field, String topics ("swap", <field>): sender, sell_token, offer_amount,
  // actual received amount, buy_token, return_amount, spread_amount, referral_fee_amount
  // (contracts/pool/src/contract.rs). history_contract_events has no event index, so fields are joined per
  // (transaction, pool). A transaction is counted when every swap in it sold the same token of that pool;
  // transactions that sold both tokens of one pool cannot be split, so they are left out and logged as `ambiguous`.
  const query = `
    WITH pools AS (
      SELECT DISTINCT regexp_extract(data_decoded, '"address":"([A-Z0-9]+)"', 1) AS pool
      FROM stellar.history_contract_events
      WHERE contract_id = '${FACTORY}'
        AND closed_at_date BETWEEN DATE '${FACTORY_FIRST_DAY}' AND DATE '${options.dateString}'
        AND type_string = 'ContractEventTypeContract'
        AND successful = true
        AND topics_decoded LIKE '%"string":"create"%'
        AND topics_decoded LIKE '%"string":"liquidity_pool"%'
    ),
    events AS (
      SELECT DISTINCT transaction_hash, contract_id, contract_event_xdr, topics_decoded, data_decoded
      FROM stellar.history_contract_events
      WHERE closed_at_date = DATE '${options.dateString}'
        AND contract_id IN (SELECT pool FROM pools)
        AND type_string = 'ContractEventTypeContract'
        AND successful = true
        AND in_successful_contract_call = true
        AND topics_decoded LIKE '%"string":"swap"%'
    ),
    fields AS (
      SELECT
        transaction_hash,
        contract_id,
        regexp_extract(topics_decoded, '"string":"(sell_token|offer_amount|buy_token|return_amount)"', 1) AS field,
        regexp_extract(data_decoded, '"address":"([A-Z0-9]+)"', 1) AS address,
        TRY_CAST(regexp_extract(data_decoded, '"i128":"([0-9]+)"', 1) AS DECIMAL(38,0)) AS amount
      FROM events
    ),
    per_tx AS (
      SELECT
        transaction_hash,
        contract_id,
        COUNT(DISTINCT CASE WHEN field = 'sell_token' THEN address END) AS sell_tokens,
        MAX(CASE WHEN field = 'sell_token' THEN address END) AS sell_token,
        MAX(CASE WHEN field = 'buy_token' THEN address END) AS buy_token,
        SUM(CASE WHEN field = 'offer_amount' THEN amount END) AS offer_amount,
        SUM(CASE WHEN field = 'return_amount' THEN amount END) AS return_amount
      FROM fields
      WHERE field IS NOT NULL
      GROUP BY 1, 2
    )
    SELECT sell_token, buy_token, CAST(SUM(offer_amount) AS VARCHAR) AS offer_amount, CAST(SUM(return_amount) AS VARCHAR) AS return_amount,
      COUNT(*) AS txs
    FROM per_tx
    WHERE sell_tokens = 1
    GROUP BY 1, 2
    UNION ALL
    SELECT 'ambiguous', NULL, NULL, NULL, COUNT(*) FROM per_tx WHERE sell_tokens <> 1
  `;

  const rows: { sell_token: string; buy_token: string | null; offer_amount: string | null; return_amount: string | null; txs: number }[] = await queryDuneSql(options, query);

  for (const row of rows) {
    if (row.sell_token === "ambiguous") {
      if (Number(row.txs) > 0) console.log(`phoenix-defi-hub ${options.dateString}: ${row.txs} transactions swapped both directions in one pool and were left out`);
      continue;
    }
    // sold side: gross amount offered; bought side: amount paid out by the pool
    const token = CORE_PREFERENCE.find((c) => c === row.sell_token || c === row.buy_token);
    if (!token) continue;
    const amount = token === row.sell_token ? row.offer_amount : row.return_amount;
    if (amount === null) throw new Error(`phoenix-defi-hub: missing swap amount for ${row.sell_token}/${row.buy_token}`);
    dailyVolume.add(token, amount);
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
      "Sum of every swap in liquidity pools registered by the Phoenix factory, counting one side per swap: the USDC, EURC or XLM side (the amount offered when sold, the amount paid out when bought), read from raw Stellar contract events.",
  },
};

export default adapter;
