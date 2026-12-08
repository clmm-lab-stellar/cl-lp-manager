// SPDX-License-Identifier: Apache-2.0
// Build FetchOptions for a window and run an adapter the way the upstream runner would for one chain.
import { Balances, type FetchOptions, type FetchResult, type HarnessContext, type SimpleAdapter } from "./types.ts";

export function parseTime(s: string): number {
  if (/^\d+$/.test(s)) return Number(s);
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T00:00:00Z` : s;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) throw new Error(`bad time ${s}`);
  return Math.floor(t / 1000);
}

export function makeOptions(chain: string, startTimestamp: number, endTimestamp: number): FetchOptions {
  if (!(endTimestamp > startTimestamp)) throw new Error("window end must be after start");
  const startOfDay = startTimestamp - (startTimestamp % 86400);
  return {
    chain,
    startTimestamp,
    endTimestamp,
    fromTimestamp: startTimestamp,
    toTimestamp: endTimestamp,
    startOfDay,
    dateString: new Date(startOfDay * 1000).toISOString().slice(0, 10),
    createBalances: () => new Balances(chain),
  };
}

export interface RunOutput {
  slug: string;
  chain: string;
  window: { start: string; end: string; startTimestamp: number; endTimestamp: number };
  dailyVolume: Record<string, string>;
  diagnostics: Record<string, number | string>;
}

export async function runAdapter(adapter: SimpleAdapter, start: number, end: number, ctx: HarnessContext): Promise<RunOutput> {
  if (adapter.version === 1 && (start % 86400 !== 0 || end - start !== 86400)) {
    throw new Error(`${adapter.slug} is a version 1 adapter: window must be one UTC day`);
  }
  const chain = adapter.chains[0];
  if (!chain) throw new Error(`${adapter.slug} has no chain`);
  const options = makeOptions(chain, start, end);
  const res: FetchResult = await adapter.fetch(options, ctx);
  return {
    slug: adapter.slug,
    chain,
    window: { start: new Date(start * 1000).toISOString(), end: new Date(end * 1000).toISOString(), startTimestamp: start, endTimestamp: end },
    dailyVolume: res.dailyVolume.getBalances(),
    diagnostics: res.diagnostics ?? {},
  };
}
