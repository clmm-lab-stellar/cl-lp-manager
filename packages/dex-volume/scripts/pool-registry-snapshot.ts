// SPDX-License-Identifier: Apache-2.0
// DLA-019: write fixtures/pool-registry/<factory>.json from Stellar Expert factory-event responses already
// recorded in a fixture set (offline; no network). Coverage bound: the last ledger of that set's capture window,
// which closed before the Stellar Expert response was fetched, so every factory event up to it is in the response.
//   node scripts/pool-registry-snapshot.ts [fixture-set]      (default soroban-2026-11-03T15-17)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PHOENIX_FACTORY } from "../src/adapters/phoenix.ts";
import { SUSHI_FACTORY } from "../src/adapters/sushiStellar.ts";
import type { PoolSnapshot } from "../src/adapters/soroban.ts";
import { HttpClient } from "../src/net/http.ts";
import { contractEvents } from "../src/stellar/expert.ts";

const root = join(import.meta.dirname, "..");
const set = process.argv[2] ?? "soroban-2026-11-03T15-17";
const EXPERT = "https://api.stellar.expert/explorer/public";
const prov = JSON.parse(readFileSync(join(root, "fixtures", set, "provenance.json"), "utf8")) as {
  window: { end: string };
  ledgerRanges: Record<string, { toLedger: number }>;
};
const coveredThroughLedger = Math.max(...Object.values(prov.ledgerRanges).map((r) => r.toLedger)) - 1;
const http = new HttpClient({ cacheDir: join(root, "fixtures", set, "http"), mode: "offline" });
const outDir = join(root, "fixtures", "pool-registry");
mkdirSync(outDir, { recursive: true });

const written: Array<{ factory: string; events: number; fetchedAt: string }> = [];
for (const factory of [SUSHI_FACTORY, PHOENIX_FACTORY]) {
  const url = `${EXPERT}/contract/${factory}/events?order=asc&limit=200`;
  const cached = http.readCache("GET", url);
  if (!cached) throw new Error(`no cached Stellar Expert response for ${factory} in fixtures/${set}`);
  if (Date.parse(prov.window.end) > Date.parse(cached.fetchedAt)) throw new Error("capture window ends after the Stellar Expert fetch; coverage bound would be wrong");
  const events = await contractEvents(http, EXPERT, factory);
  const snap: PoolSnapshot = {
    factory,
    source: url,
    fetchedAt: cached.fetchedAt,
    coveredThroughLedger,
    events: events.map((e) => ({ id: e.id, ts: e.ts, topics: e.topics, bodyXdr: e.bodyXdr })),
  };
  writeFileSync(join(outDir, `${factory}.json`), JSON.stringify(snap, null, 1) + "\n");
  written.push({ factory, events: events.length, fetchedAt: cached.fetchedAt });
}
const provenance = {
  capturedAt: written.map((w) => w.fetchedAt).sort()[0],
  script: `node scripts/pool-registry-snapshot.ts ${set}`,
  derivedFrom: `fixtures/${set}/http (recorded Stellar Expert responses)`,
  endpoints: { stellarExpertUrl: EXPERT },
  coveredThroughLedger,
  coverageRule: `last ledger of the ${set} capture window (window end ${prov.window.end}), which closed before the Stellar Expert responses were fetched`,
  factories: written,
  note: "Snapshot of public mainnet factory events, used for pool discovery when Stellar Expert refuses (HTTP 402 since 2026-11-08). Events after coveredThroughLedger come from RPC getEvents (src/adapters/soroban.ts).",
};
writeFileSync(join(outDir, "provenance.json"), JSON.stringify(provenance, null, 2) + "\n");
console.log(JSON.stringify(provenance, null, 2));
