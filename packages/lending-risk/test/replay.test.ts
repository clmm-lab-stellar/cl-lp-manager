// SPDX-License-Identifier: Apache-2.0
// End-to-end scan reproduced entirely from recorded mainnet fixtures — no network. This is the
// reproducibility guarantee: the same fixtures always produce the same report. If the fixture set is
// absent the test skips (so a fresh checkout without a capture still goes green); capture with
// `pnpm scan --mode record --fixtures fixtures/mainnet --pools <ids>`.
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { discoverPools, discoverViaBackstops } from "../src/discover.ts";
import { Fetcher } from "../src/http.ts";
import { renderMarkdown } from "../src/report.ts";
import { SorobanReader } from "../src/rpc.ts";
import { DEFAULT_PARAMS, scan } from "../src/scan.ts";

const fixtureDir = join(import.meta.dirname, "../fixtures/mainnet");
const RECORDED_POOLS = [
  "CCCCIQSDILITHMM7PBSLVDT5MISSY7R26MNZXCX4H7J5JQ5FPIYOGYFS", // YieldBlox V2 (incident pool, now on_ice)
  "CAJJZSGMMM3PD7N33TAPHGBUGTB43OC73HVIK2L2G6BNGGGYOSSYBXBD", // Fixed V2
  "CBAKAZUEJBAFA2DCGBRS2WKJT3FNIMJBHTFL76AY7XMAVEINQNNIQWAO", // Fixed v2.1 (active)
];

const haveFixtures = existsSync(fixtureDir) && readdirSync(fixtureDir).length > 0;

test("scan reproduces a full report from fixtures with no network", { skip: !haveFixtures }, async () => {
  const fetcher = new Fetcher({ mode: "replay", fixtureDir });
  const reader = new SorobanReader(fetcher);
  const report = await scan(fetcher, reader, { ...DEFAULT_PARAMS, pools: RECORDED_POOLS }, discoverPools);

  assert.equal(fetcher.liveRequests, 0, "replay must not touch the network");
  assert.ok(fetcher.replayHits > 0, "replay read fixtures");
  assert.equal(report.poolCount, 3, `expected 3 pools, got ${report.poolCount}: ${report.warnings.join("; ")}`);

  const ybx = report.pools.find((p) => p.pool === RECORDED_POOLS[0]);
  assert.ok(ybx, "YieldBlox pool present");
  assert.equal(ybx!.oracleResolution.kind, "blend-oracle-aggregator");
  assert.equal(ybx!.oracleResolution.crossSourceMedian, false, "the Blend aggregator takes no cross-source median");
  assert.ok(ybx!.reserves.length >= 6, "YieldBlox has its full reserve list");
  // Every reserve carries the structural oracle flag; the aggregator has no median, so every reserve
  // records NO_CROSS_SOURCE_MEDIAN.
  for (const res of ybx!.reserves) assert.ok(res.flags.includes("NO_CROSS_SOURCE_MEDIAN"));

  // Determinism: a second identical replay yields a byte-identical report (minus the timestamp).
  const fetcher2 = new Fetcher({ mode: "replay", fixtureDir });
  const report2 = await scan(fetcher2, new SorobanReader(fetcher2), { ...DEFAULT_PARAMS, pools: RECORDED_POOLS }, discoverPools);
  const strip = (r: typeof report) => JSON.stringify({ ...r, generatedAt: "", asOfLedger: 0 });
  assert.equal(strip(report), strip(report2), "replay is deterministic");

  // The Markdown renders without throwing and carries the read-only disclaimer.
  assert.match(renderMarkdown(report), /No transaction was signed or submitted/);
});

test("fleet replay: backstop discovery, AMM depth counted, unmodelled pools never priced", { skip: !haveFixtures }, async () => {
  const fetcher = new Fetcher({ mode: "replay", fixtureDir });
  const reader = new SorobanReader(fetcher);
  const found = await discoverViaBackstops(reader);
  assert.ok(found.length >= 8, `expected the 8 recorded pools, discovered ${found.length}`);
  const report = await scan(fetcher, reader, { ...DEFAULT_PARAMS, pools: found.map((f) => f.pool) }, discoverPools);
  assert.equal(fetcher.liveRequests, 0);
  assert.equal(report.warnings.length, 0, report.warnings.join("; "));

  const all = report.pools.flatMap((p) => p.reserves);
  const withAmm = all.filter((r) => r.depth?.source === "sdex+amm");
  assert.ok(withAmm.length > 0, "at least one reserve has modelled AMM depth");
  for (const r of withAmm) {
    const d = r.depth!;
    // The combined cost is the SDEX share plus the modelled AMM shares, never less than SDEX alone.
    const ammShare = d.venues.filter((v) => v.venue !== "sdex" && v.modelled).reduce((s, v) => s + (v.costToMoveUp ?? 0), 0);
    assert.ok(Math.abs((d.costToMoveUp ?? 0) - ((d.sdexCostToMoveUp ?? 0) + ammShare)) < 1e-6);
    assert.ok((d.costToMoveUp ?? 0) >= (d.sdexCostToMoveUp ?? 0));
    for (const v of d.venues.filter((x) => !x.modelled)) assert.equal(v.costToMoveUp, null, "unmodelled venues carry no cost");
  }
  // Median semantics are known (boolean) only for oracle builds the tool reads; any other build reports
  // null (unknown), never a guessed "no", yet still raises the conservative flag.
  for (const p of report.pools) {
    const o = p.oracleResolution;
    if (o.kind === "blend-oracle-aggregator") assert.equal(o.crossSourceMedian, false, "read aggregator: no median");
    else assert.equal(o.crossSourceMedian, null, `${p.name ?? p.pool}: unread oracle build must be unknown`);
    for (const r of p.reserves) assert.ok(r.flags.includes("NO_CROSS_SOURCE_MEDIAN"));
  }
  assert.ok(report.pools.some((p) => p.oracleResolution.crossSourceMedian === null), "the v1 pools exercise the unknown case");
  // Pool status is carried so the UI can tell live from latent exposure.
  for (const p of report.pools) assert.equal(typeof p.borrowingEnabled, "boolean");
});
