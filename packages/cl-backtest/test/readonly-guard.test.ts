// SPDX-License-Identifier: Apache-2.0
// LLR-006: fetchJson used to POST any body. It now refuses every non-read JSON-RPC body (single or batch)
// and every non-JSON-RPC POST before any network I/O and without writing the cache.
// globalThis.fetch is replaced by a counter, so "no I/O" is measured, not assumed.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { ReadOnlyViolation } from "@sik/net";
import { fetchJson } from "../src/util/http.ts";

const RPC = "https://rpc.example.invalid";
const realFetch = globalThis.fetch;
let calls = 0;
beforeEach(() => {
  calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { latestLedger: 7 } }), { status: 200 });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

test("sendTransaction, an unlisted method and a write inside a batch are refused before fetch", async () => {
  const cacheDir = join(mkdtempSync(join(tmpdir(), "clp-guard-")), "cache");
  const bodies: unknown[] = [
    { jsonrpc: "2.0", id: 1, method: "sendTransaction", params: { transaction: "AAAA" } },
    { jsonrpc: "2.0", id: 1, method: "getTransactions", params: {} },
    [
      { jsonrpc: "2.0", id: 1, method: "getEvents", params: {} },
      { jsonrpc: "2.0", id: 2, method: "sendTransaction", params: { transaction: "AAAA" } },
    ],
  ];
  for (const body of bodies) {
    await assert.rejects(() => fetchJson(RPC, { method: "POST", body, cacheDir, minIntervalMs: 0, retries: 0 }), ReadOnlyViolation);
  }
  assert.equal(calls, 0);
  assert.equal(existsSync(cacheDir) ? readdirSync(cacheDir).length : 0, 0, "a refused request writes no cache entry");
});

test("a non-JSON-RPC POST (Horizon-style submit) is refused before fetch", async () => {
  await assert.rejects(
    () => fetchJson("https://horizon.example.invalid/transactions", { method: "POST", body: { tx: "AAAA" }, minIntervalMs: 0, retries: 0 }),
    ReadOnlyViolation,
  );
  assert.equal(calls, 0);
});

test("getHealth still goes out (the guard does not block reads)", async () => {
  const res = await fetchJson<{ result: { latestLedger: number } }>(RPC, {
    method: "POST",
    body: { jsonrpc: "2.0", id: 1, method: "getHealth" },
    minIntervalMs: 0,
    retries: 0,
  });
  assert.equal(res.result.latestLedger, 7);
  assert.equal(calls, 1);
});
