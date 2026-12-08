// SPDX-License-Identifier: Apache-2.0
// DLA-021: build the dashboard data file (web/src/data/demo.json) from committed files only: fixture sets
// (expected.json + provenance.json), the cross-check summary, the pool registry snapshot, adapter metadata,
// the upstream drafts and TASKS.md. No network, no clock: the same inputs give byte-identical output.
//   node scripts/demo-data.ts            (pnpm demo:data)
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ADAPTERS } from "../src/adapters/index.ts";
import { CORE } from "../src/stellar/assets.ts";

export const ROOT = join(import.meta.dirname, "..");
export const OUT = join(ROOT, "web", "src", "data", "demo.json");

const SYMBOL: Record<string, "USDC" | "EURC" | "XLM"> = { [CORE.USDC]: "USDC", [CORE.EURC]: "EURC", [CORE.XLM]: "XLM" };

interface RunOutputJson {
  slug: string;
  window: { start: string; end: string; startTimestamp: number; endTimestamp: number };
  dailyVolume: Record<string, string>;
  diagnostics: Record<string, number | string>;
  localUsd: { usd: number; byToken: Record<string, { amount: string; price: number; usd: number }>; unpriced: Record<string, string> };
}

interface CaptureProvenance {
  capturedAt: string;
  script: string;
  window?: { start: string; end: string };
  endpoints: Record<string, string>;
  ledgerRanges?: Record<string, { fromLedger: number; toLedger: number }>;
  liveRequests: number;
  note?: string;
}

const VENUES: Record<string, { name: string; kind: string; draft?: { kind: "horizon" | "dune"; files: string[]; pr: string } }> = {
  "stellar-dex": {
    name: "Stellar DEX",
    kind: "Order book (classic protocol)",
    draft: { kind: "horizon", files: ["drafts/upstream/helpers/stellar.ts", "drafts/upstream/dexs/stellar-dex/index.ts"], pr: "drafts/pr/01-stellar-dex-and-amm.md" },
  },
  "stellar-amm": {
    name: "Stellar AMM",
    kind: "Constant-product pools (classic protocol)",
    draft: { kind: "horizon", files: ["drafts/upstream/helpers/stellar.ts", "drafts/upstream/dexs/stellar-amm/index.ts"], pr: "drafts/pr/01-stellar-dex-and-amm.md" },
  },
  "sushi-stellar": {
    name: "Sushi Stellar",
    kind: "Concentrated liquidity (Soroban)",
    draft: { kind: "dune", files: ["drafts/upstream/dexs/sushi-stellar/index.ts"], pr: "drafts/pr/02-sushi-stellar.md" },
  },
  "phoenix-defi-hub": {
    name: "Phoenix DeFi Hub",
    kind: "AMM pools (Soroban)",
    draft: { kind: "dune", files: ["drafts/upstream/dexs/phoenix-defi-hub/index.ts"], pr: "drafts/pr/03-phoenix-defi-hub.md" },
  },
  stellarbroker: { name: "StellarBroker", kind: "Swap router (aggregator)" },
};

function readJson<T>(rel: string): T {
  return JSON.parse(readFileSync(join(ROOT, rel), "utf8")) as T;
}

function units(base: string | bigint): number {
  return Number(BigInt(base)) / 1e7;
}

function num(d: Record<string, number | string>, k: string): number | null {
  const v = d[k];
  return typeof v === "number" ? v : null;
}

/** "CAS3..=130506115 CCW6..=32608600000000" -> { XLM: 13.05, USDC: 3260860 } */
function parseIssuerLeg(s: string | number | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  if (typeof s !== "string" || s === "none") return out;
  for (const part of s.split(" ")) {
    const [prefix, amount] = part.split("..=");
    const sac = Object.keys(SYMBOL).find((k) => k.startsWith(prefix ?? "?"));
    if (!sac || !amount) throw new Error(`cannot parse issuerExcludedCoreLeg part ${part}`);
    out[SYMBOL[sac] as string] = units(amount);
  }
  return out;
}

export function buildDemoData(): unknown {
  const fixturesDir = join(ROOT, "fixtures");
  const sets = readdirSync(fixturesDir)
    .filter((d) => existsSync(join(fixturesDir, d, "expected.json")))
    .sort();
  const sourceFiles: string[] = [];

  const windows = sets.map((set) => {
    const expRel = `fixtures/${set}/expected.json`;
    const provRel = `fixtures/${set}/provenance.json`;
    sourceFiles.push(expRel, provRel);
    const exp = readJson<Record<string, RunOutputJson>>(expRel);
    const prov = readJson<CaptureProvenance>(provRel);
    const first = Object.values(exp)[0];
    if (!first) throw new Error(`${expRel} is empty`);
    const { startTimestamp, endTimestamp, start, end } = first.window;
    const prices: Record<string, number> = {};
    const results = Object.values(exp).map((r) => {
      if (r.window.startTimestamp !== startTimestamp || r.window.endTimestamp !== endTimestamp) throw new Error(`${expRel}: mixed windows`);
      const d = r.diagnostics;
      const byToken = Object.entries(r.localUsd.byToken).map(([sac, t]) => {
        const symbol = SYMBOL[sac];
        if (!symbol) throw new Error(`${expRel}: unpriced non-core token ${sac}`);
        prices[symbol] = t.price;
        return { symbol, units: units(t.amount), price: t.price, usd: t.usd };
      });
      const classic = "trades" in d;
      const issuerLeg = parseIssuerLeg(d["issuerExcludedCoreLeg"]);
      return {
        slug: r.slug,
        usd: r.localUsd.usd,
        unpricedTokens: Object.keys(r.localUsd.unpriced).length,
        byToken,
        fromLedger: num(d, "fromLedger"),
        toLedger: num(d, "toLedger"),
        events: classic ? num(d, "trades") : num(d, "swaps"),
        counted: classic ? num(d, "tradesCounted") : num(d, "swapsCounted"),
        noCoreAsset: classic ? num(d, "tradesNoCoreAsset") : num(d, "swapsNoCoreAsset"),
        issuerExcluded: classic ? num(d, "tradesIssuerExcluded") : null,
        issuerExcludedLeg: issuerLeg,
        requests: classic ? num(d, "pages") : num(d, "rpcRequests"),
        requestKind: classic ? "Horizon /trades pages" : "RPC getEvents calls",
        pools: num(d, "pools"),
        poolSource: typeof d["poolSource"] === "string" ? d["poolSource"] : classic ? null : "stellar-expert",
        eventWord: classic ? "trades" : "swaps",
      };
    });
    return {
      id: set,
      start,
      end,
      hours: (endTimestamp - startTimestamp) / 3600,
      capturedAt: prov.capturedAt,
      script: prov.script,
      endpoints: prov.endpoints,
      liveRequests: prov.liveRequests,
      provenanceFile: provRel,
      prices,
      results,
    };
  });

  windows.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));

  const ccDir = readdirSync(fixturesDir).find((d) => d.startsWith("crosscheck-xlm-usdc-"));
  if (!ccDir) throw new Error("cross-check fixture missing");
  const ccSummaryRel = `fixtures/${ccDir}/summary.json`;
  const ccProvRel = `fixtures/${ccDir}/provenance.json`;
  sourceFiles.push(ccSummaryRel, ccProvRel);
  const cc = readJson<{
    pair: string;
    window: { startIso: string; endIso: string; fromLedger: number; toLedger: number };
    stellarExpert: { fetchedAt: string };
    ours: Record<string, { trades: number; pages: number }>;
    horizonTradeAggregations: { buckets: number; trades: number };
    comparisons: Array<{ what: string; ours: number; theirs: number; diffPct: number }>;
  }>(ccSummaryRel);
  const ccProv = readJson<CaptureProvenance>(ccProvRel);

  const regProvRel = "fixtures/pool-registry/provenance.json";
  sourceFiles.push(regProvRel);
  const registry = readJson<{ capturedAt: string; coveredThroughLedger: number; coverageRule: string; factories: Array<{ factory: string; events: number; fetchedAt: string }> }>(regProvRel);

  const venues = Object.values(ADAPTERS).map((a) => {
    const v = VENUES[a.slug];
    if (!v) throw new Error(`no display metadata for adapter ${a.slug}`);
    return {
      slug: a.slug,
      name: v.name,
      kind: v.kind,
      version: a.version,
      start: a.start,
      sources: a.sources,
      methodology: a.methodology["Volume"] ?? "",
      doublecounted: a.doublecounted === true,
      status: a.sources.length === 0 ? "stub" : "works",
      draft: v.draft ?? null,
    };
  });

  const draftFiles = [...new Set(venues.flatMap((v) => (v.draft ? [...v.draft.files, v.draft.pr] : [])).concat("drafts/pr/04-stellarbroker-question.md"))].sort();
  const drafts = draftFiles.map((rel) => {
    sourceFiles.push(rel);
    const text = readFileSync(join(ROOT, rel), "utf8");
    const title = rel.endsWith(".md") ? (/^# (.+)$/m.exec(text)?.[1] ?? rel) : rel.replace("drafts/upstream/", "");
    return { path: rel, title, lines: text.split("\n").length, text };
  });

  const tasks = readFileSync(join(ROOT, "TASKS.md"), "utf8");
  sourceFiles.push("TASKS.md");
  const tickets = [...tasks.matchAll(/^\| (DLA-\d{3}) \| ([^|]+) \| [^|]* \| [^|]* \| ([^|]+) \|$/gm)].map((m) => ({
    id: m[1] as string,
    title: (m[2] as string).trim(),
    status: (m[3] as string).trim(),
  }));

  const hour = windows.find((w) => w.id === "hour-2026-11-02T12");
  const sdexHour = hour?.results.find((r) => r.slug === "stellar-dex");
  const issuerFinding = sdexHour
    ? {
        window: hour?.id,
        trades: sdexHour.issuerExcluded,
        usdcUnits: sdexHour.issuerExcludedLeg["USDC"] ?? 0,
        xlmUnits: sdexHour.issuerExcludedLeg["XLM"] ?? 0,
        countedUsd: sdexHour.usd,
        xlmPrice: hour?.prices["XLM"] ?? null,
      }
    : null;

  return {
    schema: 1,
    generatedBy: "pnpm demo:data (scripts/demo-data.ts), offline from committed files",
    sourceFiles: [...new Set(sourceFiles)].sort(),
    windows,
    crosscheck: {
      pair: cc.pair,
      window: cc.window,
      stellarExpertFetchedAt: cc.stellarExpert.fetchedAt,
      ours: cc.ours,
      aggregations: cc.horizonTradeAggregations,
      comparisons: cc.comparisons,
      capturedAt: ccProv.capturedAt,
      script: ccProv.script,
      liveRequests: ccProv.liveRequests,
      provenanceFile: ccProvRel,
    },
    poolRegistry: { ...registry, provenanceFile: regProvRel },
    issuerFinding,
    venues,
    drafts,
    tickets,
  };
}

export function demoDataJson(): string {
  return JSON.stringify(buildDemoData(), null, 1) + "\n";
}

if (import.meta.main) {
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, demoDataJson());
  console.log(`wrote ${OUT.slice(ROOT.length + 1)}`);
}
