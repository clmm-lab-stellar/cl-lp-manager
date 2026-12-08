// SPDX-License-Identifier: Apache-2.0
// Local mimic of the subset of DefiLlama dimension-adapters `adapters/types.ts` that a Stellar DEX volume
// adapter needs (read via the GitHub API at commit c0bbb1a8, 2026-11-03; see SPEC.md §1). Field names and
// semantics follow upstream; nothing here is copied code.
import type { HttpClient } from "../net/http.ts";

export const CHAIN_STELLAR = "stellar"; // upstream helpers/chains.ts: STELLAR = "stellar"

/** Token-keyed balances. Token ids are Stellar contract ids (C...); amounts are integer base units (1e-7 for SACs). */
export class Balances {
  readonly chain: string;
  private readonly tokens = new Map<string, bigint>();
  private usd = 0;

  constructor(chain: string) {
    this.chain = chain;
  }

  add(token: string, amount: bigint | string | number): void {
    const v = typeof amount === "bigint" ? amount : BigInt(typeof amount === "number" ? Math.trunc(amount) : amount);
    if (v === 0n) return;
    this.tokens.set(token, (this.tokens.get(token) ?? 0n) + v);
  }

  addUSDValue(usd: number): void {
    this.usd += usd;
  }

  getBalances(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of [...this.tokens.entries()].sort(([a], [b]) => a.localeCompare(b))) out[`${this.chain}:${k}`] = v.toString();
    return out;
  }

  entries(): Array<[string, bigint]> {
    return [...this.tokens.entries()];
  }

  usdValue(): number {
    return this.usd;
  }

  clone(): Balances {
    const b = new Balances(this.chain);
    for (const [k, v] of this.tokens) b.add(k, v);
    b.addUSDValue(this.usd);
    return b;
  }

  isEmpty(): boolean {
    return this.tokens.size === 0 && this.usd === 0;
  }
}

/** Upstream FetchOptions subset. Timestamps are unix seconds; the window is half-open [startTimestamp, endTimestamp). */
export interface FetchOptions {
  chain: string;
  startTimestamp: number;
  endTimestamp: number;
  fromTimestamp: number;
  toTimestamp: number;
  startOfDay: number;
  dateString: string; // YYYY-MM-DD of startOfDay (UTC)
  createBalances: () => Balances;
}

export type FetchResult = {
  dailyVolume: Balances;
  /** Local-only diagnostics (not an upstream field); the harness prints them, upstream drafts drop them. */
  diagnostics?: Record<string, number | string>;
};

export type Fetch = (options: FetchOptions, ctx: HarnessContext) => Promise<FetchResult>;

export interface SimpleAdapter {
  /** Listing slug the adapter is shaped for (folder name upstream). */
  slug: string;
  version: 1 | 2;
  pullHourly?: boolean;
  chains: string[];
  start: string;
  fetch: Fetch;
  methodology: Record<string, string>;
  doublecounted?: boolean;
  /** Where the data comes from, for the provenance file. */
  sources: string[];
}

/** What the local harness injects instead of upstream's global helpers (fetchURL, getConfig, ...). */
export interface HarnessContext {
  http: HttpClient;
  horizonUrl: string;
  rpcUrl: string;
  stellarExpertUrl: string;
  /** Directory of pool registry snapshots (default fixtures/pool-registry; DLA-019). */
  poolRegistryDir?: string | undefined;
}

export class NotAvailable extends Error {
  readonly ticket: string;
  constructor(ticket: string, message: string) {
    super(`${ticket}: ${message}`);
    this.ticket = ticket;
  }
}
