// SPDX-License-Identifier: Apache-2.0
// Historical backtest: the reconstructed YieldBlox DAO pool configuration at the 2026-02-22 incident
// (sourced in fixtures/backtest/yieldblox-2026-02-22.json) must be flagged manipulable by the SAME
// `classify` the live scanner uses. If this stops holding, the scanner would have missed the incident.
// Both tests run src/backtest.ts::runBacktest, the exact function `pnpm demo:data` feeds the dashboard.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { runBacktest, type BacktestFixture } from "../src/backtest.ts";
import { DEFAULT_PARAMS } from "../src/scan.ts";

const fx = JSON.parse(
  readFileSync(join(import.meta.dirname, "../fixtures/backtest/yieldblox-2026-02-22.json"), "utf8"),
) as BacktestFixture;

test("the February 2026 YieldBlox USTRY configuration is flagged manipulable", () => {
  const bt = runBacktest(fx, DEFAULT_PARAMS);
  const r = bt.incident;

  // Upper bound: 5 USTRY at the +50% target price (1.057 * 1.5), a few dollars, below the cheap threshold.
  assert.ok(Math.abs(bt.costUpperBoundUsd - 5 * 1.057 * 1.5) < 1e-9, `cost bound ${bt.costUpperBoundUsd}`);
  assert.equal(r.costToManipulateUsd, bt.costUpperBoundUsd);
  assert.ok(bt.costUpperBoundUsd < DEFAULT_PARAMS.cheapToMoveMaxUsd, "cost bound must be below the cheap threshold");

  for (const f of fx.expected.flags) assert.ok(r.flags.includes(f as never), `expected flag ${f}, got ${r.flags.join(",")}`);
  assert.equal(r.manipulable, fx.expected.manipulable, "USTRY must be flagged manipulable");

  // Ratio of value taken to the cost upper bound is a lower bound on the true ratio, and still enormous.
  assert.ok(bt.ratioLowerBound > 1_000_000, `ratio lower bound ${bt.ratioLowerBound} should be very large`);
});

test("a well-configured version of the same pool (median + armed deviation) is NOT flagged", () => {
  // Counterfactual: same thin market, but the oracle takes a cross-source median and an armed bound.
  const r = runBacktest(fx, DEFAULT_PARAMS).counterfactual;
  // Thin depth still flags, but with a median + armed bound the reserve is not called manipulable.
  assert.ok(r.flags.includes("THIN_ASK_DEPTH"), "the market is unchanged, so it is still thin");
  assert.equal(r.manipulable, false, "a median + armed deviation bound should clear the manipulable flag");
});
