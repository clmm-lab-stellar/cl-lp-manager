// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { getAdapter, ADAPTERS } from "../src/adapters/index.ts";
import { Balances, NotAvailable } from "../src/harness/types.ts";
import { valueUsd } from "../src/harness/usd.ts";
import { makeOptions, parseTime, runAdapter } from "../src/harness/window.ts";
import { CacheMiss } from "../src/net/http.ts";
import { CORE } from "../src/stellar/assets.ts";
import { offlineCtx } from "./helpers.ts";

test("makeOptions mirrors upstream fields", () => {
  const o = makeOptions("stellar", parseTime("2026-11-02T12:00:00Z"), parseTime("2026-11-02T13:00:00Z"));
  assert.equal(o.startTimestamp, 1793620800);
  assert.equal(o.endTimestamp, 1793624400);
  assert.equal(o.fromTimestamp, o.startTimestamp);
  assert.equal(o.toTimestamp, o.endTimestamp);
  assert.equal(o.startOfDay, 1793577600);
  assert.equal(o.dateString, "2026-11-02");
  assert.throws(() => makeOptions("stellar", 10, 10));
});

test("version 1 adapters only accept one UTC day", async () => {
  const { ctx } = offlineCtx();
  await assert.rejects(runAdapter(getAdapter("stellarbroker"), parseTime("2026-11-02T12:00:00Z"), parseTime("2026-11-02T13:00:00Z"), ctx), /version 1/);
  await assert.rejects(runAdapter(getAdapter("stellarbroker"), parseTime("2026-11-02"), parseTime("2026-11-03"), ctx), NotAvailable);
});

test("all adapters declare methodology.Volume and the stellar chain", () => {
  for (const a of Object.values(ADAPTERS)) {
    assert.ok(a.methodology["Volume"], a.slug);
    assert.deepEqual(a.chains, ["stellar"]);
    assert.match(a.start, /^\d{4}-\d{2}-\d{2}$/);
    if (a.version === 2) assert.equal(a.pullHourly, true, a.slug);
  }
});

test("Balances: sums, skips zero, sorted chain-prefixed keys, clone is independent", () => {
  const b = new Balances("stellar");
  b.add("CB", 5n);
  b.add("CA", "7");
  b.add("CB", 0);
  b.add("CB", 1);
  const c = b.clone();
  c.add("CA", 1n);
  assert.deepEqual(b.getBalances(), { "stellar:CA": "7", "stellar:CB": "6" });
  assert.deepEqual(c.getBalances(), { "stellar:CA": "8", "stellar:CB": "6" });
});

test("valueUsd prices core tokens and reports the rest as unpriced", () => {
  const b = new Balances("stellar");
  b.add(CORE.USDC, 25_000_000n);
  b.add(CORE.XLM, 100_000_000n);
  b.add("COTHER", 3n);
  const v = valueUsd(b, { [CORE.USDC]: 1, [CORE.XLM]: 0.2 });
  assert.equal(v.usd, 2.5 + 2);
  assert.deepEqual(v.unpriced, { COTHER: "3" });
});

test("offline mode never touches the network", async () => {
  const { http } = offlineCtx();
  await assert.rejects(http.getJson("https://horizon.stellar.org/"), CacheMiss);
  http.store("GET", "https://x.test/a", undefined, { ok: 1 });
  assert.deepEqual(await http.getJson("https://x.test/a"), { ok: 1 });
  assert.equal(http.liveRequests, 0);
});
