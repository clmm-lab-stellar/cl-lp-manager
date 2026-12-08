// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { askDepthUpTo, costToMoveUp, type Level } from "../src/liquidity.ts";

test("costToMoveUp consumes only asks below the target, cheapest first", () => {
  const asks: Level[] = [
    { price: 1.0, amount: 100 },
    { price: 1.2, amount: 100 },
    { price: 2.0, amount: 100 },
  ];
  // target = 1.0 * 1.5 = 1.5; consume the 1.0 and 1.2 levels only.
  const r = costToMoveUp(asks, 1.0, 0.5);
  assert.equal(r.exhausted, false);
  assert.equal(r.depth, 200);
  assert.equal(r.cost, 100 * 1.0 + 100 * 1.2);
});

test("costToMoveUp reports exhaustion when the book cannot reach the target", () => {
  const asks: Level[] = [{ price: 1.05, amount: 5 }];
  // The YieldBlox shape: a near-empty ask side, target 100x away. Clearing it costs ~5*1.05.
  const r = costToMoveUp(asks, 1.0, 99);
  assert.equal(r.exhausted, true);
  assert.equal(r.depth, 5);
  assert.equal(Math.round(r.cost * 100) / 100, 5.25);
});

test("costToMoveUp on an empty book is free and exhausted", () => {
  const r = costToMoveUp([], 1.0, 0.5);
  assert.deepEqual(r, { cost: 0, depth: 0, exhausted: true });
});

test("costToMoveUp is order-independent (sorts internally)", () => {
  const a = costToMoveUp([{ price: 2, amount: 1 }, { price: 1, amount: 1 }], 1, 3);
  const b = costToMoveUp([{ price: 1, amount: 1 }, { price: 2, amount: 1 }], 1, 3);
  assert.deepEqual(a, b);
});

test("askDepthUpTo sums only within the price cap", () => {
  const asks: Level[] = [
    { price: 1.0, amount: 10 },
    { price: 1.5, amount: 20 },
    { price: 3.0, amount: 40 },
  ];
  assert.equal(askDepthUpTo(asks, 1.0, 2), 30); // 1.0 and 1.5 are <= 2.0; 3.0 is not.
});
