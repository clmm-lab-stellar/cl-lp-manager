#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// `lrl scan` — read-only oracle-manipulability scan over mainnet Blend pools. Writes report.json and
// report.md. Three modes: live (network, no fixtures), record (network + save fixtures), replay
// (fixtures only, no network). Replay is the reproducible path used by tests and CI.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { Fetcher, type Mode } from "./http.ts";
import { discoverPools, discoverViaBackstops } from "./discover.ts";
import { renderMarkdown } from "./report.ts";
import { DEFAULT_RPC_URLS, SorobanReader } from "./rpc.ts";
import { DEFAULT_PARAMS, scan, type ScanParams } from "./scan.ts";

interface Args {
  mode: Mode;
  fixtureDir?: string;
  outJson: string;
  outMd: string;
  pools?: string[];
  params: ScanParams;
  rpcUrls: string[];
  discover: string;
}

function parse(argv: string[]): Args {
  const a = new Map<string, string>();
  const flags = new Set<string>();
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i]!;
    if (t.startsWith("--")) {
      const key = t.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        a.set(key, next);
        i++;
      } else flags.add(key);
    }
  }
  const num = (k: string, d: number) => (a.has(k) ? Number(a.get(k)) : d);
  const params: ScanParams = {
    ...DEFAULT_PARAMS,
    movePct: num("move-pct", DEFAULT_PARAMS.movePct),
    thinAskDepthUsd: num("thin-ask-usd", DEFAULT_PARAMS.thinAskDepthUsd),
    cheapToMoveMaxUsd: num("cheap-usd", DEFAULT_PARAMS.cheapToMoveMaxUsd),
    wideStaleSeconds: num("wide-stale-s", DEFAULT_PARAMS.wideStaleSeconds),
    horizonUrl: a.get("horizon") ?? DEFAULT_PARAMS.horizonUrl,
    maxFactoryPages: num("max-pages", DEFAULT_PARAMS.maxFactoryPages ?? 10),
    amm: !flags.has("no-amm"),
  };
  return {
    mode: (a.get("mode") as Mode) ?? "live",
    fixtureDir: a.get("fixtures"),
    outJson: a.get("out-json") ?? "out/report.json",
    outMd: a.get("out-md") ?? "out/report.md",
    pools: a.get("pools")?.split(","),
    params,
    rpcUrls: a.get("rpc")?.split(",") ?? [...DEFAULT_RPC_URLS],
    discover: a.get("discover") ?? "backstops",
  };
}

async function main(): Promise<void> {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd !== "scan") {
    console.error("usage: lrl scan [--mode live|record|replay] [--fixtures DIR] [--pools C...,C...]");
    console.error("               [--out-json F] [--out-md F] [--move-pct 0.5] [--thin-ask-usd N]");
    console.error("               [--cheap-usd N] [--wide-stale-s N] [--horizon URL] [--rpc URL,URL] [--no-amm] [--discover backstops|events]");
    process.exit(cmd === undefined ? 1 : 2);
  }
  const args = parse(rest);
  if (args.mode !== "live" && !args.fixtureDir) {
    console.error(`--mode ${args.mode} needs --fixtures DIR`);
    process.exit(2);
  }
  const fetcher = new Fetcher({ mode: args.mode, fixtureDir: args.fixtureDir, minGapMs: 450, timeoutMs: 35_000, retries: 6 });
  const reader = new SorobanReader(fetcher, args.rpcUrls);
  const params = { ...args.params, pools: args.pools };
  // Default discovery: backstop reward zones + Blend-published pools (on-chain). "--discover events"
  // uses the stellar.expert factory-events API, which answered HTTP 402 on 2026-11-08 (LRL-023).
  const discover = args.discover === "events" ? discoverPools : async () => discoverViaBackstops(reader);
  const report = await scan(fetcher, reader, params, discover);

  for (const out of [args.outJson, args.outMd]) mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(resolve(args.outJson), JSON.stringify(report, null, 2));
  writeFileSync(resolve(args.outMd), renderMarkdown(report));
  const flagged = report.pools.reduce((s, p) => s + p.flaggedReserves, 0);
  console.error(
    `scanned ${report.poolCount} pools, ${flagged} reserves flagged; ${fetcher.liveRequests} live / ${fetcher.replayHits} replay requests; wrote ${args.outJson}, ${args.outMd}`,
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.stack : String(e));
  process.exit(1);
});
