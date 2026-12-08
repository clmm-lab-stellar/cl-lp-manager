// SPDX-License-Identifier: Apache-2.0
// Constant-product AMM maths used to add AMM depth to cost-to-move (LRL-015). Reference values were
// computed independently (Python, closed form) before the implementation was written.
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { validate, VALIDATION_DIR } from "../scripts/amm-validation.ts";
import { combineVenues, cpCostToMoveUp, cpSwapOut, type VenueDepth } from "../src/amm.ts";

const close = (a: number, b: number, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test("cpCostToMoveUp: hand-computed 1000/1000 pool, 30 bps fee, target 1.5", () => {
  const r = cpCostToMoveUp(1000, 1000, 0.003, 1.5);
  close(r.cost, 225.08254174035545);
  close(r.depth, 183.27830550642955);
  close(r.priceAfter, 1.5);
});

test("cpCostToMoveUp: with no fee reduces to sqrt(k * target) - y", () => {
  const r = cpCostToMoveUp(1000, 1000, 0, 1.5);
  close(r.cost, Math.sqrt(1.5e6) - 1000);
  close(r.depth, 1000 - 1e6 / Math.sqrt(1.5e6));
});

test("cpCostToMoveUp: a pool already at or above the target costs nothing to move", () => {
  const r = cpCostToMoveUp(1000, 2000, 0.003, 1.5);
  assert.equal(r.cost, 0);
  assert.equal(r.depth, 0);
});

test("cpCostToMoveUp: an empty pool contributes nothing", () => {
  const r = cpCostToMoveUp(0, 0, 0.003, 1.5);
  assert.equal(r.cost, 0);
  assert.equal(r.depth, 0);
});

test("cpSwapOut: x * a(1-f) / (y + a(1-f))", () => {
  close(cpSwapOut(1000, 1000, 0.003, 100), 90.66108938801491);
});

test("combineVenues sums modelled venues only; unmodelled venues never add cost", () => {
  const v = (venue: VenueDepth["venue"], modelled: boolean, cost: number | null, depth: number | null): VenueDepth => ({
    venue,
    id: venue,
    poolType: modelled ? "constant_product" : "concentrated",
    modelled,
    feeFraction: 0.003,
    reserveAsset: null,
    reserveQuote: null,
    spotPrice: null,
    costToMoveUp: cost,
    depthAsset: depth,
    note: "",
  });
  const c = combineVenues([v("sdex", true, 10, 5), v("classic-amm", true, 20, 7), v("aquarius", false, 999, 999)]);
  assert.equal(c.cost, 30);
  assert.equal(c.depth, 12);
  assert.equal(c.ammModelled, 1);
  assert.equal(c.ammUnmodelled, 1);
});

// Recorded cross-check against the Aquarius pool contract's own quote (scripts/amm-validation.ts).

const haveValidation = existsSync(VALIDATION_DIR) && readdirSync(VALIDATION_DIR).length > 0;

test("cpCostToMoveUp matches the Aquarius pool's own estimate_swap (recorded mainnet simulation)", { skip: !haveValidation }, async () => {
  const v = await validate("replay");
  assert.ok(Number(v.predictedInStroops) > 0, "the +50% move needs a positive input");
  assert.ok(v.diffStroops <= 2, `contract quoted ${v.contractOutStroops}, we predicted ${v.predictedOutStroops}`);
});
