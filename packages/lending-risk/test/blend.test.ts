// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { borrowingEnabled, normaliseReserve, POOL_STATUS } from "../src/blend.ts";
import { deviationArmed } from "../src/oracle.ts";

test("normaliseReserve scales 7-dec factors and applies the rate to b/d supply (v2, 12-dec rates)", () => {
  // Real XLM reserve read from the YieldBlox V2 pool on 2026-11-03.
  const r = normaliseReserve(
    "CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA",
    { c_factor: 7500000, l_factor: 7500000, util: 5000000, max_util: 7000000, decimals: 7, index: 0, enabled: true, supply_cap: "10000000000000000" },
    { b_rate: "475620562922", b_supply: "13742689794485", d_rate: "1004780406270", d_supply: "500339966598" },
    12,
  );
  assert.equal(r.cFactor, 0.75);
  assert.equal(r.lFactor, 0.75);
  assert.equal(r.maxUtil, 0.7);
  // supplied = b_supply * b_rate / 1e12 / 1e7  ≈ 653,667 XLM
  assert.ok(Math.abs(r.supplied - 653667) < 50, `supplied ${r.supplied}`);
  // borrowed = d_supply * d_rate / 1e12 / 1e7 ≈ 50,273 XLM
  assert.ok(Math.abs(r.borrowed - 50273) < 5, `borrowed ${r.borrowed}`);
});

test("normaliseReserve handles v1 9-decimal rates", () => {
  const r = normaliseReserve(
    "X",
    { c_factor: 0, l_factor: 9000000, util: 0, max_util: 8000000, decimals: 7, index: 5 },
    { b_rate: "1001663850", b_supply: "3676511491", d_rate: "1006192471", d_supply: "50549017" },
    9,
  );
  assert.equal(r.cFactor, 0); // collateral disabled
  assert.ok(Math.abs(r.supplied - 368.26) < 1, `supplied ${r.supplied}`);
});

test("pool status map matches Blend's PoolStatus enum", () => {
  assert.equal(POOL_STATUS[1], "active");
  assert.equal(POOL_STATUS[3], "on_ice");
  assert.equal(POOL_STATUS[6], "setup");
});

test("deviationArmed matches the aggregator's 0 < max_dev < 100 condition", () => {
  assert.equal(deviationArmed(0), false); // the YieldBlox USTRY/XLM configuration: check disabled
  assert.equal(deviationArmed(10), true);
  assert.equal(deviationArmed(100), false);
  assert.equal(deviationArmed(null), false);
});

test("borrowingEnabled: only active / admin_active pools accept new borrows", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map((s) => borrowingEnabled(s)),
    [true, true, false, false, false, false, false],
  );
});
