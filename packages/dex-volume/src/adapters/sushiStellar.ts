// SPDX-License-Identifier: Apache-2.0
// Sushi Stellar (SushiSwap V3 concentrated liquidity on Soroban). Listing slug: sushi-stellar (TVL only).
// Factory: CD3KRKGDRVWPXVB3VXLUMQKMX6XZ6Q2H334IVZD4XXNAMKSRVQL5GLYF
//   [S: sushi-labs/sushi src/stellar/config/simple-constants.ts SUSHISWAP_V3_FACTORY_ADDRESS, MIT, read 2026-11-03]
// Factory event `pool_created` body: { fee, pool_address, sender, tick_spacing, token0, token1 } (decoded 2026-11-03).
// Pool event topics ["swap"] (Symbol), body: { amount0, amount1, liquidity, recipient, sender, sqrt_price_x96, tick };
// amounts are signed from the pool's view (positive = into the pool), as in Uniswap V3.
import { pickCoreLeg } from "../stellar/assets.ts";
import { decodeScVal } from "../stellar/expert.ts";
import { symbolXdr, type RpcEvent } from "../stellar/rpc.ts";
import { CHAIN_STELLAR, type Balances, type SimpleAdapter } from "../harness/types.ts";
import { factoryPools, poolEvents, poolSourceDiag, windowRange, type FactoryPool } from "./soroban.ts";
import { SUSHI_FACTORY } from "@sik/venues";

// The factory address is shared with cl-backtest through @sik/venues (LLR-006); the decoders below are not
// (they read raw RPC events as bigint amounts; packages/venues/README.md says why).
export { SUSHI_FACTORY };

export function decodeSushiFactoryEvent(topics: unknown[], body: unknown): Omit<FactoryPool, "createdTs"> | undefined {
  if (topics[0] !== "pool_created") return undefined;
  const b = body as { pool_address?: string; token0?: string; token1?: string };
  if (!b.pool_address || !b.token0 || !b.token1) throw new Error("pool_created event without pool_address/token0/token1");
  return { pool: b.pool_address, token0: b.token0, token1: b.token1 };
}

export interface SushiSwap {
  amount0: bigint;
  amount1: bigint;
}

export function decodeSushiSwap(ev: Pick<RpcEvent, "value">): SushiSwap {
  const b = decodeScVal(ev.value) as { amount0?: bigint; amount1?: bigint };
  if (typeof b.amount0 !== "bigint" || typeof b.amount1 !== "bigint") throw new Error("swap event without amount0/amount1");
  return { amount0: b.amount0, amount1: b.amount1 };
}

const abs = (x: bigint): bigint => (x < 0n ? -x : x);

/** One side per swap: the core-asset leg, absolute amount (gross; V3 amount-in already includes the fee). */
export function addSushiSwap(balances: Balances, pool: FactoryPool, s: SushiSwap): boolean {
  const leg = pickCoreLeg({ token: pool.token0 as string, amount: abs(s.amount0) }, { token: pool.token1 as string, amount: abs(s.amount1) });
  if (!leg) return false;
  balances.add(leg.token, leg.amount);
  return true;
}

export const sushiStellar: SimpleAdapter = {
  slug: "sushi-stellar",
  version: 2,
  pullHourly: true,
  chains: [CHAIN_STELLAR],
  start: "2026-03-03", // first pool_created event of the factory (2026-03-03T20:51:59Z)
  async fetch(options, ctx) {
    const range = await windowRange(ctx, options.startTimestamp, options.endTimestamp);
    const { pools, source } = await factoryPools(ctx, SUSHI_FACTORY, options.endTimestamp, range.toLedger, decodeSushiFactoryEvent);
    const byId = new Map(pools.map((p) => [p.pool, p]));
    const stats = { requests: 0 };
    const events = await poolEvents(ctx, range, [...byId.keys()], [[symbolXdr("swap")]], stats);
    const dailyVolume = options.createBalances();
    let swaps = 0;
    let counted = 0;
    for (const ev of events) {
      const pool = byId.get(ev.contractId);
      if (!pool) continue;
      swaps++;
      if (addSushiSwap(dailyVolume, pool, decodeSushiSwap(ev))) counted++;
    }
    return {
      dailyVolume,
      diagnostics: { pools: pools.length, fromLedger: range.fromLedger, toLedger: range.toLedger, rpcRequests: stats.requests, swaps, swapsCounted: counted, swapsNoCoreAsset: swaps - counted, ...poolSourceDiag(source) },
    };
  },
  methodology: {
    Volume:
      "Sum of every swap in SushiSwap V3 pools created by the Sushi Stellar factory, counting one side per swap: the USDC, EURC or XLM leg. Swaps in pools with neither token are not counted.",
  },
  sources: ["Stellar Expert /contract/{factory}/events (pool_created); since 2026-11-08 (HTTP 402) a committed snapshot of those events + RPC getEvents on the factory (DLA-019)", "Stellar RPC getEvents (pool swap events, ~7 day retention)", "Horizon /ledgers/{seq}"],
};
