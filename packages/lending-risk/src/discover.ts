// SPDX-License-Identifier: Apache-2.0
// Enumerate Blend pools from each pool-factory's `deploy` events, read via the stellar.expert
// contract-events API (read-only GET). A factory emits one `deploy` event per pool it creates;
// the event body is the deployed pool's contract address.
import { xdr, scValToNative } from "@stellar/stellar-sdk";
import type { Fetcher } from "./http.ts";
import type { SorobanReader } from "./rpc.ts";

/** Known mainnet Blend pool factories [P: blend-capital/blend-utils mainnet.contracts.json, docs-v2]. */
export const KNOWN_FACTORIES: { id: string; label: string }[] = [
  { id: "CCZD6ESMOGMPWH2KRO4O7RGTAPGTUPFWFQBELQSS7ZUK63V3TZWETGAG", label: "poolFactory v1" },
  { id: "CDSYOAVXFY7SM5S64IZPPPYB4GVGGLMQVFREPSQQEZVIWXX5R23G4QSU", label: "poolFactory v2" },
  { id: "CACUXRNBUFV7BFPKUDLVJFQI6H7EHHNSJPOFJSCWJCYUUYMORM6C63AL", label: "poolFactory v2.1" },
];

const SX = "https://api.stellar.expert/explorer/public";

interface EventRecord {
  topics?: string[];
  bodyXdr?: string;
  ts?: number;
  contract?: string;
}
interface EventsPage {
  _embedded?: { records?: EventRecord[] };
  _links?: { next?: { href?: string } };
}

export interface DiscoveredPool {
  pool: string;
  factory: string;
  factoryLabel: string;
  deployedAt: number | null;
}

/** All pools a factory deployed. Follows pagination up to `maxPages` (100 events per page). */
export async function poolsFromFactory(
  fetcher: Fetcher,
  factory: { id: string; label: string },
  maxPages = 10,
): Promise<DiscoveredPool[]> {
  const out: DiscoveredPool[] = [];
  const seen = new Set<string>();
  let href: string | undefined = `${SX}/contract/${factory.id}/events?limit=100&order=asc`;
  for (let page = 0; page < maxPages && href; page++) {
    const body = (await fetcher.getJson(href)) as EventsPage;
    const records = body._embedded?.records ?? [];
    if (records.length === 0) break;
    for (const e of records) {
      if (!(e.topics ?? []).includes("deploy") || !e.bodyXdr) continue;
      const pool = decodeAddress(e.bodyXdr);
      if (pool && !seen.has(pool)) {
        seen.add(pool);
        out.push({ pool, factory: factory.id, factoryLabel: factory.label, deployedAt: e.ts ?? null });
      }
    }
    const next = body._links?.next?.href;
    href = next ? absolutise(next) : undefined;
  }
  return out;
}

export async function discoverPools(
  fetcher: Fetcher,
  factories = KNOWN_FACTORIES,
  maxPages = 10,
): Promise<DiscoveredPool[]> {
  const all: DiscoveredPool[] = [];
  for (const f of factories) all.push(...(await poolsFromFactory(fetcher, f, maxPages)));
  return all;
}

function decodeAddress(bodyXdr: string): string | null {
  try {
    const v = scValToNative(xdr.ScVal.fromXDR(bodyXdr, "base64"));
    return typeof v === "string" && v.startsWith("C") ? v : null;
  } catch {
    return null;
  }
}

function absolutise(href: string): string {
  return href.startsWith("http") ? href : `${SX}${href.startsWith("/") ? "" : "/"}${href.replace(/^\/explorer\/public/, "")}`;
}

/**
 * Pools Blend itself publishes by name [P: blend-capital/blend-utils mainnet.contracts.json, read
 * 2026-11-08]. Used with the reward zones below because the stellar.expert events API answered
 * HTTP 402 (payment required) on 2026-11-08, so factory `deploy` enumeration is unavailable without
 * an archive indexer (LRL-023). Not every pool a factory deployed is in this set.
 */
export const PUBLISHED_POOLS: { id: string; label: string }[] = [
  { id: "CDVQVKOY2YSXS2IC7KN6MNASSHPAO7UN2UR2ON4OI2SKMFJNVAMDX6DP", label: "Fixed (v1)" },
  { id: "CBP7NO6F7FRDHSOFQBT2L2UWYIZ2PU76JKVRYAQTG3KZSQLYAOKIF2WB", label: "YieldBlox (v1)" },
  { id: "CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD", label: "FixedV2" },
  { id: "CCCCIQSDILITHMM7PBSLVDT5MISSY7R26MNZXCX4H7J5JQ5FPIYOGYFS", label: "YieldBloxV2" },
];

export interface DiscoveredViaBackstop {
  pool: string;
  factory: string;
  factoryLabel: string;
  backstop: string | null;
  /** "reward-zone" when the backstop lists it, "published" when only Blend's contract list names it. */
  via: "reward-zone" | "published";
}

/**
 * On-chain discovery without an events indexer: each factory's instance storage holds `PoolMeta`
 * with its backstop; each backstop holds its reward zone (v2: `reward_zone()`, v1: persistent `RZ`).
 * The union with PUBLISHED_POOLS is returned. All reads go through `SorobanReader`, so record/replay
 * covers them.
 */
export async function discoverViaBackstops(
  r: SorobanReader,
  factories = KNOWN_FACTORIES,
): Promise<DiscoveredViaBackstop[]> {
  const out = new Map<string, DiscoveredViaBackstop>();
  for (const f of factories) {
    const inst = await r.instance(f.id);
    const meta = inst?.storage["PoolMeta"] as { backstop?: string } | undefined;
    const backstop = meta?.backstop ?? null;
    if (!backstop) continue;
    let zone = (await r.tryCall(backstop, "reward_zone")) as string[] | undefined;
    if (!Array.isArray(zone)) {
      const rz = await r.persistent(backstop, xdr.ScVal.scvSymbol("RZ"));
      zone = Array.isArray(rz?.value) ? (rz.value as string[]) : [];
    }
    for (const pool of zone) {
      if (!out.has(pool)) out.set(pool, { pool, factory: f.id, factoryLabel: f.label, backstop, via: "reward-zone" });
    }
  }
  for (const p of PUBLISHED_POOLS) {
    if (!out.has(p.id)) out.set(p.id, { pool: p.id, factory: "published", factoryLabel: p.label, backstop: null, via: "published" });
  }
  return [...out.values()];
}
