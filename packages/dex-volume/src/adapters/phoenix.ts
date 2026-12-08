// SPDX-License-Identifier: Apache-2.0
// Phoenix DeFi Hub (Soroban AMM: XYK and stable pools). Listing slug: phoenix-defi-hub (TVL only).
// Factory: CB4SVAWJA6TSRNOJZ7W2AWFW46D5VR4ZMFZKDIKXEINZCZEGZCJZCKMI
//   [S: Phoenix-Protocol-Group/phoenix-contracts scripts/upgrade_mainnet.sh FACTORY_ADDRESS, read 2026-11-03;
//    GPL-3.0 repo: facts only, no code copied]
// Factory event topics ["create","liquidity_pool"] (String), body = pool address.
// A pool swap emits a run of events with String topics ("swap", <field>): sender, sell_token, offer_amount,
// actual received amount, buy_token, return_amount, spread_amount, referral_fee_amount (order observed on
// mainnet 2026-11-03 and in contracts/pool/src/contract.rs).
import { pickCoreLeg } from "../stellar/assets.ts";
import { decodeScVal } from "../stellar/expert.ts";
import { stringXdr, type RpcEvent } from "../stellar/rpc.ts";
import { CHAIN_STELLAR, type Balances, type SimpleAdapter } from "../harness/types.ts";
import { factoryPools, poolEvents, poolSourceDiag, windowRange, type FactoryPool } from "./soroban.ts";

export const PHOENIX_FACTORY = "CB4SVAWJA6TSRNOJZ7W2AWFW46D5VR4ZMFZKDIKXEINZCZEGZCJZCKMI";

export function decodePhoenixFactoryEvent(topics: unknown[], body: unknown): Omit<FactoryPool, "createdTs"> | undefined {
  if (topics[0] !== "create" || topics[1] !== "liquidity_pool") return undefined;
  if (typeof body !== "string") throw new Error("create/liquidity_pool event body is not an address");
  return { pool: body };
}

export interface PhoenixSwap {
  pool: string;
  txHash: string;
  sellToken: string;
  offerAmount: bigint;
  buyToken: string;
  returnAmount: bigint;
}

const FIELDS = ["sell_token", "offer_amount", "buy_token", "return_amount"] as const;
type Field = (typeof FIELDS)[number];

/**
 * Re-assemble swaps from the per-field events. Events arrive in (ledger, tx, op, event index) order; one swap
 * is a contiguous run inside one transaction and one pool. A run missing any field throws.
 */
export function assemblePhoenixSwaps(events: Array<Pick<RpcEvent, "contractId" | "txHash" | "topic" | "value">>): PhoenixSwap[] {
  const out: PhoenixSwap[] = [];
  let cur: Partial<Record<Field, unknown>> & { pool?: string; txHash?: string } = {};
  const flush = (): void => {
    if (cur.pool === undefined) return;
    const missing = FIELDS.filter((f) => cur[f] === undefined);
    if (missing.length) throw new Error(`incomplete Phoenix swap in tx ${cur.txHash}: missing ${missing.join(",")}`);
    out.push({
      pool: cur.pool,
      txHash: cur.txHash as string,
      sellToken: cur.sell_token as string,
      offerAmount: cur.offer_amount as bigint,
      buyToken: cur.buy_token as string,
      returnAmount: cur.return_amount as bigint,
    });
    cur = {};
  };
  for (const ev of events) {
    const t0 = decodeScVal(ev.topic[0] as string);
    const t1 = decodeScVal(ev.topic[1] as string);
    if (t0 !== "swap" || typeof t1 !== "string") continue;
    if (!(FIELDS as readonly string[]).includes(t1)) continue;
    const field = t1 as Field;
    // a new swap starts at sell_token, or whenever the pool/tx changes, or a field repeats
    if (field === "sell_token" || cur.pool !== ev.contractId || cur.txHash !== ev.txHash || cur[field] !== undefined) flush();
    if (cur.pool === undefined) {
      cur.pool = ev.contractId;
      cur.txHash = ev.txHash;
    }
    cur[field] = decodeScVal(ev.value);
  }
  flush();
  return out;
}

/** One side per swap: the core-asset leg; the sold side is the gross offer amount, the bought side what the pool paid out. */
export function addPhoenixSwap(balances: Balances, s: PhoenixSwap): boolean {
  const leg = pickCoreLeg({ token: s.sellToken, amount: s.offerAmount }, { token: s.buyToken, amount: s.returnAmount });
  if (!leg) return false;
  balances.add(leg.token, leg.amount);
  return true;
}

export const phoenix: SimpleAdapter = {
  slug: "phoenix-defi-hub",
  version: 2,
  pullHourly: true,
  chains: [CHAIN_STELLAR],
  start: "2024-05-07", // first create/liquidity_pool event of the factory
  async fetch(options, ctx) {
    const range = await windowRange(ctx, options.startTimestamp, options.endTimestamp);
    const { pools, source } = await factoryPools(ctx, PHOENIX_FACTORY, options.endTimestamp, range.toLedger, decodePhoenixFactoryEvent);
    const stats = { requests: 0 };
    const topics = FIELDS.map((f) => [stringXdr("swap"), stringXdr(f)]);
    // A filter's `topics` is a list of topic patterns matched with OR, so the four field patterns share one filter.
    const events = await poolEvents(ctx, range, pools.map((p) => p.pool), topics, stats);
    const swaps = assemblePhoenixSwaps(events);
    const dailyVolume = options.createBalances();
    let counted = 0;
    for (const s of swaps) if (addPhoenixSwap(dailyVolume, s)) counted++;
    return {
      dailyVolume,
      diagnostics: { pools: pools.length, fromLedger: range.fromLedger, toLedger: range.toLedger, rpcRequests: stats.requests, swaps: swaps.length, swapsCounted: counted, swapsNoCoreAsset: swaps.length - counted, ...poolSourceDiag(source) },
    };
  },
  methodology: {
    Volume:
      "Sum of every swap in liquidity pools registered by the Phoenix factory, counting one side per swap: the USDC, EURC or XLM leg (gross offer amount when sold, amount paid out when bought). Swaps in pools with neither token are not counted.",
  },
  sources: ["Stellar Expert /contract/{factory}/events (create/liquidity_pool); since 2026-11-08 (HTTP 402) a committed snapshot of those events + RPC getEvents on the factory (DLA-019)", "Stellar RPC getEvents (pool swap events, ~7 day retention)", "Horizon /ledgers/{seq}"],
};
