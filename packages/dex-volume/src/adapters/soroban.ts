// SPDX-License-Identifier: Apache-2.0
// Shared Soroban plumbing: factory-based pool discovery and swap-event collection (Stellar RPC getEvents,
// 5 filters x 5 contract ids per request).
//
// Pool discovery (DLA-019). Primary source: Stellar Expert's contract event history (full history, free until
// 2026-11-07). On 2026-11-08 that endpoint answered `402 Payment Required`; agents do not pay or sign up, so
// when Stellar Expert refuses (401/402/403), or is absent from an offline cache, pools come from:
//   1. a committed snapshot of the factory's Stellar Expert events (fixtures/pool-registry/<factory>.json,
//      fetched 2026-11-03, covering every ledger up to `coveredThroughLedger`), plus
//   2. Stellar RPC getEvents on the factory contract for ledgers after the snapshot.
// RPC keeps ~7 days of events, so the fallback throws once the snapshot is older than the retention window.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { HarnessContext } from "../harness/types.ts";
import { CacheMiss, HttpError } from "../net/http.ts";
import { contractEvents, decodeScVal } from "../stellar/expert.ts";
import { ledgerRangeForWindow, type LedgerRange } from "../stellar/horizon.ts";
import { eventsInRange, rpcHealth, type EventFilter, type RpcEvent } from "../stellar/rpc.ts";

export interface FactoryPool {
  pool: string;
  createdTs: number;
  token0?: string | undefined;
  token1?: string | undefined;
}

/** One factory event, whatever the source. `topics` are decoded natives; `bodyXdr` is the base64 ScVal body. */
export interface FactoryEvent {
  id: string;
  ts: number;
  topics: unknown[];
  bodyXdr: string;
}

export type PoolSource = "stellar-expert" | "registry-snapshot" | "registry-snapshot+rpc";

/** fixtures/pool-registry/<factory>.json (written by scripts/pool-registry-snapshot.ts). */
export interface PoolSnapshot {
  factory: string;
  /** URL the events were read from. */
  source: string;
  fetchedAt: string;
  /** Every factory event in ledgers <= this one is in `events` (a ledger known to have closed before fetchedAt). */
  coveredThroughLedger: number;
  events: FactoryEvent[];
}

export const DEFAULT_POOL_REGISTRY_DIR = join(import.meta.dirname, "..", "..", "fixtures", "pool-registry");

export function loadPoolSnapshot(dir: string, factory: string): PoolSnapshot | undefined {
  const p = join(dir, `${factory}.json`);
  if (!existsSync(p)) return undefined;
  const s = JSON.parse(readFileSync(p, "utf8")) as PoolSnapshot;
  if (s.factory !== factory || !Number.isInteger(s.coveredThroughLedger) || !Array.isArray(s.events)) throw new Error(`malformed pool registry snapshot ${p}`);
  return s;
}

/** Ledger sequence of a Stellar Expert or RPC event id ("<TOID>-<index>"; the TOID's high 32 bits are the ledger). */
export function ledgerOfEventId(id: string): number {
  const toid = id.split("-")[0];
  if (!toid || !/^\d+$/.test(toid)) throw new Error(`event id without TOID: ${id}`);
  return Number(BigInt(toid) >> 32n);
}

/** Stellar Expert refused (auth/payment) or is not in the offline cache: use the registry fallback. */
export function expertUnavailable(e: unknown, expertUrl: string): boolean {
  if (e instanceof HttpError) return e.url.startsWith(expertUrl) && [401, 402, 403].includes(e.status);
  if (e instanceof CacheMiss) return e.url.startsWith(expertUrl);
  return false;
}

/** Factory events with ts < untilTs. `untilLedger` is the first ledger after the window (exclusive bound for RPC). */
export async function factoryEvents(
  ctx: HarnessContext,
  factory: string,
  untilTs: number,
  untilLedger: number,
): Promise<{ events: FactoryEvent[]; source: PoolSource }> {
  try {
    const evs = await contractEvents(ctx.http, ctx.stellarExpertUrl, factory, untilTs);
    return { events: evs.map((e) => ({ id: e.id, ts: e.ts, topics: e.topics, bodyXdr: e.bodyXdr })), source: "stellar-expert" };
  } catch (e) {
    if (!expertUnavailable(e, ctx.stellarExpertUrl)) throw e;
  }
  const dir = ctx.poolRegistryDir ?? DEFAULT_POOL_REGISTRY_DIR;
  const snap = loadPoolSnapshot(dir, factory);
  if (!snap) throw new Error(`Stellar Expert is unavailable and there is no pool registry snapshot for ${factory} in ${dir} (DLA-019)`);
  // Keep snapshot events up to its coverage bound only; later ones come from RPC (no duplicates).
  const events = snap.events.filter((e) => e.ts < untilTs && ledgerOfEventId(e.id) <= snap.coveredThroughLedger);
  const from = snap.coveredThroughLedger + 1;
  if (untilLedger <= from) return { events, source: "registry-snapshot" };
  const health = await rpcHealthOnce(ctx);
  if (health && from < health.oldestLedger) {
    throw new Error(
      `pool registry snapshot for ${factory} covers ledgers <= ${snap.coveredThroughLedger}, but RPC retention starts at ${health.oldestLedger}: ` +
        `factory events in between cannot be read. Refresh the snapshot from a full-history source (DLA-019).`,
    );
  }
  const filters: EventFilter[] = [{ type: "contract", contractIds: [factory] }];
  for (const ev of await eventsInRange(ctx.http, ctx.rpcUrl, from, untilLedger, filters)) {
    if (ev.inSuccessfulContractCall === false) continue;
    const ts = Math.floor(Date.parse(ev.ledgerClosedAt) / 1000);
    if (ts >= untilTs) continue;
    events.push({ id: ev.id, ts, topics: ev.topic.map(decodeScVal), bodyXdr: ev.value });
  }
  return { events, source: "registry-snapshot+rpc" };
}

/** Pools created by `factory` before `untilTs`, decoded by `decode` (returns undefined for non-create events). */
export async function factoryPools(
  ctx: HarnessContext,
  factory: string,
  untilTs: number,
  untilLedger: number,
  decode: (topics: unknown[], body: unknown) => Omit<FactoryPool, "createdTs"> | undefined,
): Promise<{ pools: FactoryPool[]; source: PoolSource }> {
  const { events, source } = await factoryEvents(ctx, factory, untilTs, untilLedger);
  const pools: FactoryPool[] = [];
  for (const e of events) {
    const p = decode(e.topics, decodeScVal(e.bodyXdr));
    if (p) pools.push({ ...p, createdTs: e.ts });
  }
  return { pools, source };
}

/** Diagnostics field, present only when the fallback was used (older fixtures predate it and stay unchanged). */
export function poolSourceDiag(source: PoolSource): Record<string, string> {
  return source === "stellar-expert" ? {} : { poolSource: source };
}

export function chunk<T>(xs: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

/** Swap events from `contracts` in the ledger range, filtered by `topics` (same topic filter for every contract). */
export async function poolEvents(
  ctx: HarnessContext,
  range: LedgerRange,
  contracts: string[],
  topics: string[][],
  stats: { requests: number },
): Promise<RpcEvent[]> {
  const health = await rpcHealthOnce(ctx);
  if (health && range.fromLedger < health.oldestLedger) {
    throw new Error(`RPC retention starts at ledger ${health.oldestLedger}; window starts at ${range.fromLedger}. Use a warehouse source for older days (SPEC.md §4).`);
  }
  const out: RpcEvent[] = [];
  for (const group of chunk(contracts, 25)) {
    const filters: EventFilter[] = chunk(group, 5).map((ids) => ({ type: "contract", contractIds: ids, topics }));
    out.push(...(await eventsInRange(ctx.http, ctx.rpcUrl, range.fromLedger, range.toLedger, filters, stats)));
  }
  return out.filter((e) => e.inSuccessfulContractCall !== false);
}

// Health is a live-only check (its response changes every ledger, so it is never cached as a fixture).
async function rpcHealthOnce(ctx: HarnessContext): Promise<{ oldestLedger: number } | undefined> {
  if (ctx.http.mode === "offline") return undefined;
  return rpcHealth(ctx.http.uncached(), ctx.rpcUrl);
}

export async function windowRange(ctx: HarnessContext, start: number, end: number): Promise<LedgerRange> {
  return ledgerRangeForWindow(ctx.http, ctx.horizonUrl, start, end);
}
