// SPDX-License-Identifier: Apache-2.0
// `pnpm demo:data` (LRL-021): build the dashboard's data file from committed captures only.
//   1. Replay the recorded mainnet fleet (fixtures/mainnet) through the real scanner: no network.
//   2. Run the YieldBlox 2026-02-22 reconstruction through the same `classify` the scan uses,
//      plus the hardened counterfactual (src/backtest.ts, the function test/backtest.test.ts asserts).
//   3. Replay the Aquarius estimate_swap cross-check (fixtures/amm-validation).
// Writes web/src/data/demo.json (every number carries where it came from) and out/report.{json,md}.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { discoverViaBackstops } from "../src/discover.ts";
import { Fetcher } from "../src/http.ts";
import { runBacktest, type BacktestFixture } from "../src/backtest.ts";
import { renderMarkdown } from "../src/report.ts";
import { SorobanReader } from "../src/rpc.ts";
import { DEFAULT_PARAMS, scan } from "../src/scan.ts";
import { validate } from "./amm-validation.ts";

const root = join(import.meta.dirname, "..");
const fixtureDir = join(root, "fixtures/mainnet");
if (!existsSync(fixtureDir) || readdirSync(fixtureDir).length === 0) {
  console.error("demo:data: fixtures/mainnet is empty; record it with `node scripts/capture.ts` first");
  process.exit(1);
}
const capture = JSON.parse(readFileSync(join(root, "fixtures/mainnet.provenance.json"), "utf8")) as {
  captureStartedAt: string;
  captureFinishedAt: string;
  latestLedgerSeen: number | null;
  discovery: string;
  capturedPools: string[];
  failedPools: { pool: string; reason: string }[];
  sources: string[];
  capturedBy: string;
};

// 1. Fleet replay ------------------------------------------------------------------------------
const fetcher = new Fetcher({ mode: "replay", fixtureDir });
const reader = new SorobanReader(fetcher);
const discovered = await discoverViaBackstops(reader);
const report = await scan(
  fetcher,
  reader,
  { ...DEFAULT_PARAMS, pools: discovered.map((d) => d.pool).filter((p) => capture.capturedPools.includes(p)) },
  async () => [],
);
if (fetcher.liveRequests !== 0) throw new Error("demo:data must not touch the network");
// generatedAt is the capture time, not the replay time, so the file is reproducible.
report.generatedAt = capture.captureFinishedAt;

// 2. Backtest ------------------------------------------------------------------------------------
// src/backtest.ts::runBacktest is the very function test/backtest.test.ts asserts.
interface BacktestFile extends BacktestFixture {
  _comment: string;
  sources: Record<string, string>;
  pool: string;
  ustryReserve: BacktestFixture["ustryReserve"] & { lFactor: number; suppliedUnits: number };
  ustryBook: BacktestFixture["ustryBook"] & { comment: string };
  _expected_note: string;
}
const fx = JSON.parse(readFileSync(join(root, "fixtures/backtest/yieldblox-2026-02-22.json"), "utf8")) as BacktestFile;
const fxProv = JSON.parse(readFileSync(join(root, "fixtures/backtest/yieldblox-2026-02-22.provenance.json"), "utf8")) as {
  incidentLedgers: number[];
  incidentDate: string;
  sources: string[];
  estimatedFields: Record<string, string>;
  kind: string;
};
const bt = runBacktest(fx, DEFAULT_PARAMS);
const incident = bt.incident;

// 3. AMM cross-check ----------------------------------------------------------------------------
const ammValidation = existsSync(join(root, "fixtures/amm-validation")) ? await validate("replay") : null;

const demo = {
  schema: "https://sik/lending-risk-lab/demo/v1",
  builtBy: "pnpm demo:data (scripts/demo-data.ts), replay only, no network",
  capture: {
    kind: "recorded",
    startedAt: capture.captureStartedAt,
    finishedAt: capture.captureFinishedAt,
    ledger: capture.latestLedgerSeen,
    discovery: capture.discovery,
    capturedBy: capture.capturedBy,
    sources: capture.sources,
    failedPools: capture.failedPools,
    fixtureDir: "fixtures/mainnet",
  },
  discovered,
  report,
  backtest: {
    pool: fx.pool,
    incidentDate: fxProv.incidentDate,
    incidentLedgers: fxProv.incidentLedgers,
    kind: fxProv.kind,
    sources: fxProv.sources,
    sourceNotes: fx.sources,
    estimatedFields: fxProv.estimatedFields,
    expectedNote: fx._expected_note,
    oracle: fx.oracle,
    reserve: fx.ustryReserve,
    book: fx.ustryBook,
    poolBorrowableOtherUsd: fx.poolBorrowableOtherUsd,
    movePct: DEFAULT_PARAMS.movePct,
    costToMove: {
      costUpperBoundUsd: bt.costUpperBoundUsd,
      askDepthBoundAsset: fx.ustryBook.askDepthBoundAsset,
      targetPrice: bt.targetPrice,
      ratioLowerBound: bt.ratioLowerBound,
    },
    incident,
    counterfactual: { oracle: { sourceCount: 3, crossSourceMedian: true, maxDevPct: 10 }, result: bt.counterfactual },
  },
  ammValidation,
};

const outFile = join(root, "web/src/data/demo.json");
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(demo, null, 2) + "\n");
mkdirSync(join(root, "out"), { recursive: true });
writeFileSync(join(root, "out/report.json"), JSON.stringify(report, null, 2) + "\n");
writeFileSync(join(root, "out/report.md"), renderMarkdown(report));
const flagged = report.pools.reduce((s, p) => s + p.flaggedReserves, 0);
console.error(
  `demo:data: ${report.poolCount} pools, ${report.pools.reduce((s, p) => s + p.reserves.length, 0)} reserves, ${flagged} flagged; backtest manipulable=${incident.manipulable}; wrote web/src/data/demo.json, out/report.{json,md}`,
);
