// SPDX-License-Identifier: Apache-2.0
// Read-only Stellar RPC getEvents paging. Public RPCs keep about 7 days of events (ledgerRetentionWindow
// 120960 on the three providers probed 2026-11-03), so this source only serves recent windows.
import { nativeToScVal } from "@stellar/stellar-sdk";
import type { HttpClient } from "../net/http.ts";

export interface RpcEvent {
  type: string;
  ledger: number;
  ledgerClosedAt: string;
  contractId: string;
  id: string;
  txHash: string;
  inSuccessfulContractCall?: boolean;
  topic: string[]; // base64 ScVal
  value: string; // base64 ScVal
}

export interface EventFilter {
  type: "contract";
  contractIds?: string[];
  topics?: string[][];
}

interface GetEventsResult {
  events: RpcEvent[];
  latestLedger: number;
  oldestLedger?: number;
  cursor?: string;
}

interface RpcResponse<T> {
  result?: T;
  error?: { code: number; message: string };
}

export function symbolXdr(s: string): string {
  return nativeToScVal(s, { type: "symbol" }).toXDR("base64");
}
export function stringXdr(s: string): string {
  return nativeToScVal(s, { type: "string" }).toXDR("base64");
}

const CHUNK = 2000; // ledgers per request window; keeps each scan small for public providers

/** All matching events in ledgers [fromLedger, toLedger). Filters: at most 5 (RPC limit). */
export async function eventsInRange(
  http: HttpClient,
  rpcUrl: string,
  fromLedger: number,
  toLedger: number,
  filters: EventFilter[],
  stats?: { requests: number },
): Promise<RpcEvent[]> {
  if (filters.length === 0 || filters.length > 5) throw new Error("getEvents takes 1-5 filters");
  const out: RpcEvent[] = [];
  const limit = 1000;
  for (let s = fromLedger; s < toLedger; s += CHUNK) {
    const e = Math.min(toLedger, s + CHUNK);
    let cursor: string | undefined;
    for (let guard = 0; guard < 1000; guard++) {
      const params: Record<string, unknown> = cursor
        ? { endLedger: e, filters, pagination: { cursor, limit } }
        : { startLedger: s, endLedger: e, filters, pagination: { limit } };
      const res = await http.postJson<RpcResponse<GetEventsResult>>(rpcUrl, { jsonrpc: "2.0", id: 1, method: "getEvents", params });
      if (stats) stats.requests++;
      if (res.error || !res.result) throw new Error(`getEvents error: ${JSON.stringify(res.error)}`);
      for (const ev of res.result.events) if (ev.ledger >= s && ev.ledger < e) out.push(ev);
      if (res.result.events.length < limit || !res.result.cursor) break;
      cursor = res.result.cursor;
    }
  }
  // de-duplicate on event id (chunk edges) and keep ledger order
  const seen = new Set<string>();
  return out.filter((ev) => (seen.has(ev.id) ? false : (seen.add(ev.id), true))).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export async function rpcHealth(http: HttpClient, rpcUrl: string): Promise<{ latestLedger: number; oldestLedger: number }> {
  const res = await http.postJson<RpcResponse<{ latestLedger: number; oldestLedger: number }>>(rpcUrl, { jsonrpc: "2.0", id: 1, method: "getHealth" });
  if (!res.result) throw new Error(`getHealth failed: ${JSON.stringify(res.error)}`);
  return res.result;
}
