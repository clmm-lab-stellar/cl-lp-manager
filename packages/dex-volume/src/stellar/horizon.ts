// SPDX-License-Identifier: Apache-2.0
// Read-only Horizon helpers: time -> ledger resolution and exhaustive trade paging for a ledger range.
import type { HttpClient } from "../net/http.ts";

export interface HorizonLedger {
  sequence: number;
  closed_at: string;
}

export interface HorizonTrade {
  id: string;
  paging_token: string;
  ledger_close_time: string;
  trade_type: "orderbook" | "liquidity_pool";
  base_amount: string;
  base_asset_type: string;
  base_asset_code?: string;
  base_asset_issuer?: string;
  counter_amount: string;
  counter_asset_type: string;
  counter_asset_code?: string;
  counter_asset_issuer?: string;
  base_liquidity_pool_id?: string;
  counter_liquidity_pool_id?: string;
  base_account?: string;
  counter_account?: string;
}

interface Page<T> {
  _embedded: { records: T[] };
}

/** Stellar TOID: ledger in the high 32 bits. Trade ids are "<operation toid>-<index>". */
export function ledgerOfPagingToken(token: string): number {
  const toid = token.split("-")[0];
  if (!toid) throw new Error(`bad paging token ${token}`);
  return Number(BigInt(toid) >> 32n);
}

export function cursorForLedger(ledger: number): string {
  return (BigInt(ledger) << 32n).toString();
}

/** "12.3456789" -> 123456789n (7 decimals, Stellar classic amount precision). */
export function amountToStroops(s: string): bigint {
  const m = /^(\d+)(?:\.(\d{1,7}))?$/.exec(s);
  if (!m) throw new Error(`bad amount ${s}`);
  return BigInt(m[1] as string) * 10_000_000n + BigInt(((m[2] ?? "") + "0000000").slice(0, 7));
}

/** Anchor used for the first guess only (any ledger works; this one was read on 2026-11-03). */
const ANCHOR = { sequence: 65280000, time: Date.parse("2026-11-03T06:07:19Z") / 1000 };
const GUESS_SECONDS_PER_LEDGER = 5.9; // [E] first-guess only; the search below is exact

export async function getLedger(http: HttpClient, horizon: string, seq: number): Promise<HorizonLedger> {
  return http.getJson<HorizonLedger>(`${horizon}/ledgers/${seq}`);
}

/**
 * First ledger whose close time is >= t (unix seconds). Uses a secant search on immutable /ledgers/{seq}
 * responses, then a binary search on the bracket. Typical cost: 6-12 requests per boundary.
 */
export async function ledgerAtOrAfter(http: HttpClient, horizon: string, t: number): Promise<number> {
  const closeOf = async (seq: number): Promise<number> => Date.parse((await getLedger(http, horizon, seq)).closed_at) / 1000;
  let g = Math.round(ANCHOR.sequence + (t - ANCHOR.time) / GUESS_SECONDS_PER_LEDGER);
  let lo = -1; // closes < t
  let hi = -1; // closes >= t
  for (let i = 0; i < 12 && (lo < 0 || hi < 0); i++) {
    const c = await closeOf(g);
    if (c < t) {
      lo = Math.max(lo, g);
      g = g + Math.max(1, Math.ceil((t - c) / GUESS_SECONDS_PER_LEDGER));
    } else {
      hi = hi < 0 ? g : Math.min(hi, g);
      g = g - Math.max(1, Math.ceil((c - t) / GUESS_SECONDS_PER_LEDGER) + 1);
    }
  }
  if (lo < 0 || hi < 0) throw new Error(`could not bracket ledger for t=${t}`);
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if ((await closeOf(mid)) < t) lo = mid;
    else hi = mid;
  }
  return hi;
}

export interface LedgerRange {
  /** inclusive */
  fromLedger: number;
  /** exclusive */
  toLedger: number;
}

export async function ledgerRangeForWindow(http: HttpClient, horizon: string, start: number, end: number): Promise<LedgerRange> {
  const fromLedger = await ledgerAtOrAfter(http, horizon, start);
  const toLedger = await ledgerAtOrAfter(http, horizon, end);
  return { fromLedger, toLedger };
}

/**
 * Every trade of `tradeType` in ledgers [fromLedger, toLedger), in ascending order.
 * Horizon trade paging tokens embed the ledger, so the range is exact (no time-string comparisons).
 */
export async function* tradesInRange(
  http: HttpClient,
  horizon: string,
  range: LedgerRange,
  tradeType: "orderbook" | "liquidity_pool",
  stats?: { pages: number },
  /** extra query string, e.g. a pair filter from horizonAssetParams (cross-checks only) */
  extraQuery = "",
): AsyncGenerator<HorizonTrade> {
  let cursor = cursorForLedger(range.fromLedger);
  for (;;) {
    const page = await http.getJson<Page<HorizonTrade>>(`${horizon}/trades?${extraQuery ? `${extraQuery}&` : ""}cursor=${cursor}&order=asc&limit=200&trade_type=${tradeType}`);
    if (stats) stats.pages++;
    const records = page._embedded.records;
    for (const r of records) {
      const l = ledgerOfPagingToken(r.paging_token);
      if (l < range.fromLedger) continue;
      if (l >= range.toLedger) return;
      yield r;
    }
    const last = records[records.length - 1];
    if (!last || records.length < 200) {
      // Horizon returned a short page: we reached the ingested head. A window that ends beyond the head
      // must not be reported as complete.
      throw new Error(`Horizon trades ended before ledger ${range.toLedger} (window not yet closed?)`);
    }
    cursor = last.paging_token;
  }
}

export interface TradeAggregation {
  timestamp: string;
  trade_count: string;
  base_volume: string;
  counter_volume: string;
  avg: string;
  open: string;
  close: string;
}

export function horizonAssetParams(prefix: "base" | "counter", a: { type: string; code?: string; issuer?: string }): string {
  if (a.type === "native") return `${prefix}_asset_type=native`;
  return `${prefix}_asset_type=${a.type}&${prefix}_asset_code=${a.code}&${prefix}_asset_issuer=${a.issuer}`;
}

/** /trade_aggregations buckets for one pair. Resolution in ms (60000, 300000, 900000, 3600000, 86400000, 604800000). */
export async function tradeAggregations(
  http: HttpClient,
  horizon: string,
  base: { type: string; code?: string; issuer?: string },
  counter: { type: string; code?: string; issuer?: string },
  start: number,
  end: number,
  resolutionMs: number,
): Promise<TradeAggregation[]> {
  const out: TradeAggregation[] = [];
  let url: string | undefined =
    `${horizon}/trade_aggregations?${horizonAssetParams("base", base)}&${horizonAssetParams("counter", counter)}` +
    `&start_time=${start * 1000}&end_time=${end * 1000}&resolution=${resolutionMs}&limit=200&order=asc`;
  for (let i = 0; url && i < 100; i++) {
    const page: Page<TradeAggregation> & { _links?: { next?: { href: string } } } = await http.getJson(url);
    out.push(...page._embedded.records);
    if (page._embedded.records.length < 200) break;
    url = page._links?.next?.href;
  }
  return out;
}
