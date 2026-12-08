// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderMarkdown } from "../src/report.ts";
import type { Report } from "../src/types.ts";

const rep: Report = {
  schema: "https://sik/lending-risk-lab/report/v0",
  generatedAt: "2026-11-03T00:00:00.000Z",
  network: "public",
  mode: "replay",
  asOfLedger: 65000000,
  params: { movePct: 0.5, thinAskDepthUsd: 25000, cheapToMoveMaxUsd: 1000, wideStaleSeconds: 600 },
  factories: ["CDSYOAVXFY7SM5S64IZPPPYB4GVGGLMQVFREPSQQEZVIWXX5R23G4QSU"],
  poolCount: 1,
  warnings: ["Cpool: example warning"],
  pools: [
    {
      pool: "CCCCIQSDILITHMM7PBSLVDT5MISSY7R26MNZXCX4H7J5JQ5FPIYOGYFS",
      version: "v2",
      name: "YieldBlox",
      statusName: "on_ice",
      borrowingEnabled: false,
      oracle: "CD74A3C54EKUVEGUC6WNTUPOTHB624WFKXN3IYTFJGX3EHXDXHCYMXXR",
      oracleResolution: {
        oracle: "CD74A3C54EKUVEGUC6WNTUPOTHB624WFKXN3IYTFJGX3EHXDXHCYMXXR",
        kind: "blend-oracle-aggregator",
        wasmHash: "8cf43882",
        baseAsset: "CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75",
        decimals: 7,
        maxAgeSeconds: 900,
        resolutionSeconds: 300,
        sourceCount: 1,
        crossSourceMedian: false,
        perAsset: {},
        notes: ["single upstream source: no cross-source median possible"],
      },
      flaggedReserves: 1,
      worstRatio: 50000,
      reserves: [
        {
          asset: "CBLV4ATSIWU67CFSQU2NVRKINQIKUZ2ODSZBUJTJ43VJVRSBTZYOPNUR",
          symbol: "USTRY",
          index: 5,
          enabled: true,
          usableAsCollateral: true,
          cFactor: 0.95,
          suppliedUsd: 13000,
          borrowedUsd: 0,
          borrowableAgainstUsd: 500000,
          priceUsd: 1.057,
          depth: null,
          costToManipulateUsd: 5,
          movePct: 0.5,
          manipulabilityRatio: 100000,
          manipulable: true,
          flags: ["NO_CROSS_SOURCE_MEDIAN", "SINGLE_SOURCE", "DEVIATION_UNBOUNDED", "THIN_ASK_DEPTH", "CHEAP_TO_MOVE"],
          estimates: ["cost-to-move +50% ≈ $5 [E, SDEX order-book lower bound]"],
        },
      ],
    },
  ],
};

test("renderMarkdown produces a summary, the per-pool table and the flagged reserve", () => {
  const md = renderMarkdown(rep);
  assert.match(md, /# Lending Risk Lab/);
  assert.match(md, /Reserves flagged manipulable: \*\*1\*\*/);
  assert.match(md, /YieldBlox/);
  assert.match(md, /blend-oracle-aggregator/);
  assert.match(md, /\*\*YES\*\*/); // the manipulable reserve
  assert.match(md, /no cross-source median/);
  assert.match(md, /lower bound/);
  assert.match(md, /USTRY/); // reserves are shown by symbol
  assert.match(md, /example warning/);
});
