// SPDX-License-Identifier: Apache-2.0
// Read Blend pool state (v1 by storage, v2/v2.1 by getters) into one normalised shape.
// Factor fields are 7-decimal fixed point in both versions; v1 rates are 9-decimal, v2 rates 12-decimal
// [P: blend-contracts v1/v2 storage.rs; observed on mainnet 2026-11-03].
import { xdr } from "@stellar/stellar-sdk";
import { addr, type SorobanReader } from "./rpc.ts";
import type { PoolSnapshot, ReserveSnapshot } from "./types.ts";

export const POOL_STATUS: Record<number, string> = {
  0: "admin_active",
  1: "active",
  2: "admin_on_ice",
  3: "on_ice",
  4: "admin_frozen",
  5: "frozen",
  6: "setup",
};

/**
 * Whether the pool accepts NEW borrows. Blend disables borrowing when a pool is on ice and both
 * borrowing and supplying when it is frozen [S: Blend docs, pool status]. A manipulated price on a
 * pool that cannot lend is a latent exposure, not a live one (it returns if the pool is re-activated).
 */
export function borrowingEnabled(status: number): boolean {
  return status === 0 || status === 1;
}

const F7 = 1e7;

interface RawConfig {
  c_factor: number;
  l_factor: number;
  util: number;
  max_util: number;
  decimals: number;
  index: number;
  enabled?: boolean;
  supply_cap?: bigint | string;
}
interface RawData {
  b_rate: bigint | string;
  d_rate: bigint | string;
  b_supply: bigint | string;
  d_supply: bigint | string;
}

export function normaliseReserve(
  asset: string,
  cfg: RawConfig,
  data: RawData,
  rateDecimals: 9 | 12,
): ReserveSnapshot {
  const scale = 10 ** cfg.decimals;
  const rs = 10 ** rateDecimals;
  const supplied = (Number(BigInt(data.b_supply)) * Number(BigInt(data.b_rate))) / rs / scale;
  const borrowed = (Number(BigInt(data.d_supply)) * Number(BigInt(data.d_rate))) / rs / scale;
  return {
    asset,
    index: cfg.index,
    decimals: cfg.decimals,
    enabled: cfg.enabled ?? true,
    cFactor: cfg.c_factor / F7,
    lFactor: cfg.l_factor / F7,
    util: cfg.util / F7,
    maxUtil: cfg.max_util / F7,
    supplyCap: cfg.supply_cap === undefined ? null : Number(BigInt(cfg.supply_cap)) / scale,
    supplied,
    borrowed,
  };
}

/** Read a pool. Detects the version from the exported function list of its wasm. */
export async function readPool(r: SorobanReader, pool: string, functions: string[]): Promise<PoolSnapshot> {
  if (functions.includes("get_config") && functions.includes("get_reserve")) return readV2(r, pool);
  if (functions.includes("submit") && functions.includes("update_pool")) return readV1(r, pool);
  throw new Error(`${pool}: not a recognised Blend pool interface`);
}

async function readV2(r: SorobanReader, pool: string): Promise<PoolSnapshot> {
  const cfg = (await r.call(pool, "get_config")) as { oracle: string; status: number; max_positions: number };
  const list = (await r.call(pool, "get_reserve_list")) as string[];
  const inst = await r.instance(pool);
  const reserves: ReserveSnapshot[] = [];
  for (const a of list) {
    const res = (await r.call(pool, "get_reserve", [addr(a)])) as { config: RawConfig; data: RawData };
    reserves.push(normaliseReserve(a, res.config, res.data, 12));
  }
  return {
    pool,
    version: "v2",
    name: typeof inst?.storage["Name"] === "string" ? (inst.storage["Name"] as string) : null,
    wasmHash: inst?.wasmHash ?? null,
    oracle: cfg.oracle,
    status: cfg.status,
    statusName: POOL_STATUS[cfg.status] ?? "unknown",
    maxPositions: cfg.max_positions,
    reserves,
  };
}

async function readV1(r: SorobanReader, pool: string): Promise<PoolSnapshot> {
  const inst = await r.instance(pool);
  const cfg = inst?.storage["Config"] as { oracle: string; status: number; max_positions: number } | undefined;
  if (!cfg) throw new Error(`${pool}: v1 pool has no Config in instance storage`);
  const rl = await r.persistent(pool, xdr.ScVal.scvSymbol("ResList"));
  const list = (rl?.value ?? []) as string[];
  const reserves: ReserveSnapshot[] = [];
  for (const a of list) {
    const c = await r.persistent(pool, xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("ResConfig"), addr(a)]));
    const d = await r.persistent(pool, xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("ResData"), addr(a)]));
    if (!c || !d) continue;
    reserves.push(normaliseReserve(a, c.value as RawConfig, d.value as RawData, 9));
  }
  return {
    pool,
    version: "v1",
    name: typeof inst?.storage["Name"] === "string" ? (inst.storage["Name"] as string) : null,
    wasmHash: inst?.wasmHash ?? null,
    oracle: cfg.oracle,
    status: cfg.status,
    statusName: POOL_STATUS[cfg.status] ?? "unknown",
    maxPositions: cfg.max_positions,
    reserves,
  };
}
