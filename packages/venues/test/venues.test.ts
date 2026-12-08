// SPDX-License-Identifier: Apache-2.0
// The shared venue layer. The CP maths reference values are the ones in lending-risk/test/amm.test.ts
// (computed independently, Python closed form); repeated here so this package is checked on its own.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AQUA_API, cpCostToMoveUp, cpSwapOut, SUSHI_FACTORY } from "../src/index.ts";

const close = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test("constants are the values both former copies held", () => {
  assert.equal(SUSHI_FACTORY, "CD3KRKGDRVWPXVB3VXLUMQKMX6XZ6Q2H334IVZD4XXNAMKSRVQL5GLYF");
  assert.equal(AQUA_API, "https://amm-api.aqua.network");
});

test("cpCostToMoveUp: 1000/1000 pool, 30 bps fee, target 1.5", () => {
  const r = cpCostToMoveUp(1000, 1000, 0.003, 1.5);
  close(r.cost, 225.08254174035545);
  close(r.depth, 183.27830550642955);
  close(r.priceAfter, 1.5);
});

test("cpCostToMoveUp: no fee reduces to sqrt(k * target) - y; at or above target and empty pools cost nothing", () => {
  const r = cpCostToMoveUp(1000, 1000, 0, 1.5);
  close(r.cost, Math.sqrt(1.5e6) - 1000);
  assert.deepEqual(cpCostToMoveUp(1000, 2000, 0.003, 1.5), { cost: 0, depth: 0, priceAfter: 2 });
  assert.deepEqual(cpCostToMoveUp(0, 0, 0.003, 1.5), { cost: 0, depth: 0, priceAfter: 0 });
});

test("cpSwapOut: x * a(1-f) / (y + a(1-f))", () => {
  close(cpSwapOut(1000, 1000, 0.003, 100), 90.66108938801491);
});
