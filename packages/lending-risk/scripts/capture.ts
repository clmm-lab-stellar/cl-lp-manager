// SPDX-License-Identifier: Apache-2.0
// Record a mainnet fleet fixture set (LRL-017): discover pools (backstop reward zones + Blend-published pools by default;
// "--discover events" for factory deploy events), then scan them ONE POOL AT A TIME through one recording Fetcher (its in-run memo means shared reads
// such as order books and the Aquarius pool list are fetched once). A pool that fails is retried up to
// `--retries` times; what still fails is listed in the provenance file, never silently dropped.
// Read-only: only GETs and the read RPC methods in http.ts::READ_ONLY_RPC are used.
//
//   node scripts/capture.ts [--fixtures fixtures/mainnet] [--retries 3] [--pools C...,C...]
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { discoverPools, discoverViaBackstops, KNOWN_FACTORIES, PUBLISHED_POOLS } from "../src/discover.ts";
import { Fetcher } from "../src/http.ts";
import { DEFAULT_RPC_URLS, SorobanReader } from "../src/rpc.ts";
import { DEFAULT_PARAMS, scan } from "../src/scan.ts";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const fixtureDir = arg("fixtures") ?? "fixtures/mainnet";
const retries = Number(arg("retries") ?? 3);
const startedAt = new Date().toISOString();

const fetcher = new Fetcher({ mode: "record", fixtureDir, minGapMs: 500, timeoutMs: 35_000, retries: 6 });
const reader = new SorobanReader(fetcher, [...DEFAULT_RPC_URLS]);

const explicit = arg("pools")?.split(",");
const discovered = explicit
  ? explicit.map((pool) => ({ pool, factory: "explicit", factoryLabel: "explicit", deployedAt: null }))
  : arg("discover") === "events"
    ? await discoverPools(fetcher, KNOWN_FACTORIES, DEFAULT_PARAMS.maxFactoryPages ?? 10)
    : await discoverViaBackstops(reader, KNOWN_FACTORIES);
const ids = [...new Set(discovered.map((d) => d.pool))];
console.error(`capture: ${ids.length} pools to record into ${fixtureDir}`);

const captured: string[] = [];
const failed: { pool: string; reason: string }[] = [];
for (const [i, pool] of ids.entries()) {
  let lastReason = "";
  let ok = false;
  for (let attempt = 0; attempt <= retries && !ok; attempt++) {
    const rep = await scan(fetcher, reader, { ...DEFAULT_PARAMS, pools: [pool] }, discoverPools);
    if (rep.poolCount === 1) ok = true;
    else lastReason = rep.warnings.join("; ") || "no pool assessed";
    // A pool whose interface is not Blend's will never succeed; do not hammer it.
    if (/not a recognised Blend pool|no wasm/.test(lastReason)) break;
  }
  if (ok) captured.push(pool);
  else failed.push({ pool, reason: lastReason.slice(0, 300) });
  console.error(`capture: [${i + 1}/${ids.length}] ${pool} ${ok ? "ok" : `FAILED: ${lastReason.slice(0, 120)}`}`);
}

const provenance = {
  fixtureDir,
  capturedBy: `node scripts/capture.ts --fixtures ${fixtureDir} (one pool per scan, shared recording Fetcher)`,
  captureStartedAt: startedAt,
  captureFinishedAt: new Date().toISOString(),
  network: "Stellar public (mainnet), read-only",
  sources: [
    `Soroban RPC simulateTransaction + getLedgerEntries: ${DEFAULT_RPC_URLS.join(", ")}`,
    "Horizon /order_book and /liquidity_pools: https://horizon.stellar.org",
    ...(arg("discover") === "events" ? ["stellar.expert contract events (pool discovery): https://api.stellar.expert/explorer/public"] : []),
    "Aquarius public pool list (discovery only; reserves re-read on-chain): https://amm-api.aqua.network/pools/",
  ],
  factories: KNOWN_FACTORIES,
  discovery:
    arg("discover") === "events"
      ? "factory deploy events (stellar.expert)"
      : "backstop reward zones (on-chain, via each factory PoolMeta.backstop) + Blend-published pools (blend-utils mainnet.contracts.json)",
  discoveredList: discovered,
  publishedPools: PUBLISHED_POOLS,
  discoveredPools: ids.length,
  capturedPools: captured,
  failedPools: failed,
  latestLedgerSeen: reader.latestLedger || null,
  liveRequests: fetcher.liveRequests,
  keying: "SHA-256(url or 'rpc:'+method | JSON body), first 32 hex chars; each file records url, body, capturedAt",
  privateData: "none; no keys; simulation source is a public account not controlled by this project",
};
writeFileSync(resolve(`${fixtureDir}.provenance.json`), JSON.stringify(provenance, null, 2) + "\n");
console.error(
  `capture: ${captured.length}/${ids.length} pools recorded, ${failed.length} failed, ${fetcher.liveRequests} live requests, ledger ${reader.latestLedger}`,
);
