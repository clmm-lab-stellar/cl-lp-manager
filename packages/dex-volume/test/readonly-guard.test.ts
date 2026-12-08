// SPDX-License-Identifier: Apache-2.0
// LLR-006: HttpClient used to POST any body. It now refuses every non-read JSON-RPC body (single or batch)
// and every non-JSON-RPC POST in live mode, before any network I/O and without writing the cache.
// globalThis.fetch is replaced by a counter, so "no I/O" is measured, not assumed.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { ReadOnlyViolation } from "@sik/net";
import { HttpClient } from "../src/net/http.ts";

const RPC = "https://rpc.example.invalid";
const realFetch = globalThis.fetch;
let calls = 0;
beforeEach(() => {
  calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { latestLedger: 7, oldestLedger: 1 } }), { status: 200 });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

function liveClient(): { http: HttpClient; cacheDir: string } {
  const cacheDir = join(mkdtempSync(join(tmpdir(), "dla-guard-")), "cache");
  return { http: new HttpClient({ cacheDir, mode: "live", minIntervalMs: 0, retries: 0 }), cacheDir };
}

test("live mode: sendTransaction, an unlisted method and a write inside a batch are refused before fetch", async () => {
  const { http, cacheDir } = liveClient();
  const bodies: unknown[] = [
    { jsonrpc: "2.0", id: 1, method: "sendTransaction", params: { transaction: "AAAA" } },
    { jsonrpc: "2.0", id: 1, method: "getTransactions", params: {} },
    [
      { jsonrpc: "2.0", id: 1, method: "getHealth" },
      { jsonrpc: "2.0", id: 2, method: "sendTransaction", params: { transaction: "AAAA" } },
    ],
  ];
  for (const b of bodies) await assert.rejects(() => http.postJson(RPC, b), ReadOnlyViolation);
  assert.equal(calls, 0);
  assert.equal(http.liveRequests, 0);
  assert.equal(existsSync(cacheDir) ? readdirSync(cacheDir).length : 0, 0, "a refused request writes no cache entry");
});

test("live mode: a non-JSON-RPC POST (Horizon-style submit) is refused, also on the uncached client", async () => {
  const { http } = liveClient();
  await assert.rejects(() => http.postJson("https://horizon.example.invalid/transactions", { tx: "AAAA" }), ReadOnlyViolation);
  await assert.rejects(() => http.uncached().postJson(RPC, { jsonrpc: "2.0", id: 1, method: "sendTransaction" }), ReadOnlyViolation);
  assert.equal(calls, 0);
});

test("live mode: getHealth still goes out (the guard does not block reads)", async () => {
  const { http } = liveClient();
  const res = await http.uncached().postJson<{ result: { latestLedger: number } }>(RPC, { jsonrpc: "2.0", id: 1, method: "getHealth" });
  assert.equal(res.result.latestLedger, 7);
  assert.equal(calls, 1);
});
