// SPDX-License-Identifier: Apache-2.0
// LLR-006: the Fetcher refuses every non-read JSON-RPC call in live and record mode before any network I/O.
// globalThis.fetch is replaced by a counter, so "no I/O" is measured, not assumed.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { ReadOnlyViolation } from "@sik/net";
import { Fetcher } from "../src/http.ts";

const realFetch = globalThis.fetch;
let calls = 0;
beforeEach(() => {
  calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: { ok: true } }), { status: 200 });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

test("live mode: sendTransaction and an unlisted method are refused before fetch is called", async () => {
  const f = new Fetcher({ mode: "live", minGapMs: 0 });
  for (const m of ["sendTransaction", "getTransactions", "submitTransaction"]) {
    await assert.rejects(() => f.postJsonRpc(["https://rpc.example.invalid"], m, {}), ReadOnlyViolation);
  }
  assert.equal(calls, 0);
  assert.equal(f.liveRequests, 0);
});

test("record mode: a refused call writes no fixture", async () => {
  const dir = join(mkdtempSync(join(tmpdir(), "lrl-guard-")), "fx");
  const f = new Fetcher({ mode: "record", fixtureDir: dir, minGapMs: 0 });
  await assert.rejects(() => f.postJsonRpc(["https://rpc.example.invalid"], "sendTransaction", { transaction: "AAAA" }), ReadOnlyViolation);
  assert.equal(calls, 0);
  assert.equal(existsSync(dir) ? readdirSync(dir).length : 0, 0);
});

test("live mode: a read method still goes out (the guard does not block reads)", async () => {
  const f = new Fetcher({ mode: "live", minGapMs: 0 });
  const res = (await f.postJsonRpc(["https://rpc.example.invalid"], "getLatestLedger", {})) as { ok: boolean };
  assert.equal(res.ok, true);
  assert.equal(calls, 1);
});
