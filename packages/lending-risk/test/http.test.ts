// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Fetcher, FixtureMissing, READ_ONLY_RPC, requestKey } from "../src/http.ts";

test("READ_ONLY_RPC excludes every write method", () => {
  for (const m of ["sendTransaction", "sendTransactions"]) assert.equal(READ_ONLY_RPC.has(m), false);
  assert.ok(READ_ONLY_RPC.has("simulateTransaction"));
  assert.ok(READ_ONLY_RPC.has("getLedgerEntries"));
});

test("postJsonRpc refuses a non-read method without touching the network", async () => {
  const f = new Fetcher({ mode: "live" });
  await assert.rejects(() => f.postJsonRpc(["https://example.invalid"], "sendTransaction", {}), /non-read RPC/);
  assert.equal(f.liveRequests, 0);
});

test("requestKey is stable and depends on body", () => {
  assert.equal(requestKey("u", { a: 1 }), requestKey("u", { a: 1 }));
  assert.notEqual(requestKey("u", { a: 1 }), requestKey("u", { a: 2 }));
});

test("replay reads a recorded fixture and never hits the network", async () => {
  const dir = mkdtempSync(join(tmpdir(), "lrl-fx-"));
  const key = requestKey("rpc:getLedgerEntries", { keys: ["k"] });
  writeFileSync(join(dir, `${key}.json`), JSON.stringify({ key, response: { entries: [], latestLedger: 42 } }));
  const f = new Fetcher({ mode: "replay", fixtureDir: dir });
  const res = (await f.postJsonRpc(["https://example.invalid"], "getLedgerEntries", { keys: ["k"] })) as { latestLedger: number };
  assert.equal(res.latestLedger, 42);
  assert.equal(f.liveRequests, 0);
  assert.equal(f.replayHits, 1);
});

test("replay throws FixtureMissing for an unrecorded request", async () => {
  const dir = mkdtempSync(join(tmpdir(), "lrl-fx-"));
  const f = new Fetcher({ mode: "replay", fixtureDir: dir });
  await assert.rejects(() => f.getJson("https://example.invalid/x"), FixtureMissing);
});

test("an identical request within one run is answered from memory (one read per key)", async () => {
  const dir = mkdtempSync(join(tmpdir(), "lrl-fx-"));
  const url = "https://example.invalid/order_book?x=1";
  const key = requestKey(url);
  writeFileSync(join(dir, `${key}.json`), JSON.stringify({ key, response: { asks: [] } }));
  const f = new Fetcher({ mode: "replay", fixtureDir: dir });
  await f.getJson(url);
  await f.getJson(url);
  assert.equal(f.replayHits, 1, "second identical GET must not re-read the fixture");
  assert.equal(f.memoHits, 1);
});
