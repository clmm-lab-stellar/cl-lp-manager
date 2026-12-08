// SPDX-License-Identifier: Apache-2.0
// dla CLI.
//   node src/cli.ts run <slug> --start <t> --end <t> [--offline] [--cache <dir>]
//   node src/cli.ts capture <set> --start <t> --end <t> <slug...>     (live; writes fixtures/<set>/)
//   node src/cli.ts crosscheck-xlm-usdc [--cache <dir>]       (live; writes fixtures/crosscheck-xlm-usdc-<end>/)
//   node src/cli.ts list
// Any command takes --interval-ms <n> (minimum spacing between requests; default 550).
// <t> is YYYY-MM-DD, an ISO timestamp, or unix seconds. Windows are half-open [start, end).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ADAPTERS, getAdapter } from "./adapters/index.ts";
import { HttpClient, type HttpMode } from "./net/http.ts";
import type { HarnessContext } from "./harness/types.ts";
import { corePrices, valueUsd } from "./harness/usd.ts";
import { Balances } from "./harness/types.ts";
import { parseTime, runAdapter, type RunOutput } from "./harness/window.ts";
import { crosscheckXlmUsdc } from "./crosscheck/sdex.ts";

export const ENDPOINTS = {
  horizonUrl: "https://horizon.stellar.org",
  rpcUrl: "https://mainnet.sorobanrpc.com",
  stellarExpertUrl: "https://api.stellar.expert/explorer/public",
} as const;

export const PROJECT_ROOT = join(import.meta.dirname, "..");

export function makeContext(cacheDir: string, mode: HttpMode, minIntervalMs?: number): HarnessContext {
  return { http: new HttpClient(minIntervalMs === undefined ? { cacheDir, mode } : { cacheDir, mode, minIntervalMs }), ...ENDPOINTS };
}

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
}
function bool(args: string[], name: string): boolean {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return false;
  args.splice(i, 1);
  return true;
}

export function balancesFromOutput(o: RunOutput): Balances {
  const b = new Balances(o.chain);
  for (const [k, v] of Object.entries(o.dailyVolume)) b.add(k.slice(o.chain.length + 1), v);
  return b;
}

export async function runWithUsd(slug: string, start: number, end: number, ctx: HarnessContext) {
  const out = await runAdapter(getAdapter(slug), start, end, ctx);
  const prices = await corePrices(ctx, start, end);
  return { ...out, localUsd: valueUsd(balancesFromOutput(out), prices) };
}

async function main(argv: string[]): Promise<void> {
  const args = [...argv];
  const cmd = args.shift();
  if (cmd === "list") {
    for (const a of Object.values(ADAPTERS)) console.log(`${a.slug}\tv${a.version}\tstart=${a.start}\t${a.sources.join(" | ") || "(no source)"}`);
    return;
  }
  const intervalS = flag(args, "interval-ms");
  const interval = intervalS === undefined ? undefined : Number(intervalS);
  if (cmd === "crosscheck-xlm-usdc") {
    const cache = flag(args, "cache") ?? join(PROJECT_ROOT, ".cache", "http");
    const ctx = makeContext(cache, "live", interval);
    const summary = await crosscheckXlmUsdc(ctx);
    const dir = join(PROJECT_ROOT, "fixtures", `crosscheck-xlm-usdc-${summary.window.endIso.slice(0, 16).replace(":", "")}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "summary.json"), JSON.stringify(summary, null, 2) + "\n");
    writeFileSync(
      join(dir, "provenance.json"),
      JSON.stringify(
        {
          capturedAt: summary.stellarExpert.fetchedAt,
          script: "node src/cli.ts crosscheck-xlm-usdc",
          endpoints: ENDPOINTS,
          ledgerRange: { fromLedger: summary.window.fromLedger, toLedger: summary.window.toLedger },
          liveRequests: ctx.http.liveRequests,
          note: "Derived summary only. Raw Horizon pages stay in the gitignored .cache/ (size); the Stellar Expert market snapshot is live-only and is copied into summary.json.",
        },
        null,
        2,
      ) + "\n",
    );
    console.log(JSON.stringify(summary.comparisons, null, 2));
    return;
  }
  const startS = flag(args, "start");
  const endS = flag(args, "end");
  if (!startS || !endS) throw new Error("--start and --end are required");
  const start = parseTime(startS);
  const end = parseTime(endS);
  if (cmd === "run") {
    const offline = bool(args, "offline");
    const cache = flag(args, "cache") ?? join(PROJECT_ROOT, ".cache", "http");
    const slug = args.shift();
    if (!slug) throw new Error("run <slug>");
    const ctx = makeContext(cache, offline ? "offline" : "live", interval);
    const res = await runWithUsd(slug, start, end, ctx);
    console.log(JSON.stringify({ ...res, http: { live: ctx.http.liveRequests, cached: ctx.http.cacheHits } }, null, 2));
    return;
  }
  if (cmd === "capture") {
    const set = args.shift();
    if (!set || args.length === 0) throw new Error("capture <set> <slug...>");
    const dir = join(PROJECT_ROOT, "fixtures", set);
    mkdirSync(dir, { recursive: true });
    const ctx = makeContext(join(dir, "http"), "live", interval);
    const results: Record<string, unknown> = {};
    const capturedAt = new Date().toISOString();
    for (const slug of args) {
      const r = await runWithUsd(slug, start, end, ctx);
      results[slug] = r;
      console.error(`${slug}: ${JSON.stringify(r.diagnostics)} usd~${r.localUsd.usd.toFixed(2)}`);
    }
    writeFileSync(join(dir, "expected.json"), JSON.stringify(results, null, 2) + "\n");
    const provenance = {
      capturedAt,
      script: `node src/cli.ts capture ${set} --start ${startS} --end ${endS} ${Object.keys(results).join(" ")}`,
      window: { start: new Date(start * 1000).toISOString(), end: new Date(end * 1000).toISOString() },
      endpoints: ENDPOINTS,
      ledgerRanges: Object.fromEntries(
        Object.entries(results).map(([k, v]) => {
          const d = (v as RunOutput).diagnostics;
          return [k, { fromLedger: d["fromLedger"], toLedger: d["toLedger"] }];
        }),
      ),
      liveRequests: ctx.http.liveRequests,
      note: "Read-only GET/POST captures of public mainnet data. Each file under http/ stores request, fetch time, status and body (gzip JSON).",
    };
    writeFileSync(join(dir, "provenance.json"), JSON.stringify(provenance, null, 2) + "\n");
    return;
  }
  throw new Error(`unknown command ${cmd}`);
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
