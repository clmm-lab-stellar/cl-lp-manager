// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { READ_ONLY_RPC, ReadOnlyViolation, assertReadOnlyRequest, assertReadOnlyRpcMethod, isReadOnlyRpcMethod, sleep } from "../src/index.ts";

const RPC = "https://rpc.example.invalid";
const rpc = (method: unknown) => ({ jsonrpc: "2.0", id: 1, method, params: {} });

test("the allowlist holds exactly the read methods the packages call", () => {
  assert.deepEqual([...READ_ONLY_RPC].sort(), [
    "getEvents",
    "getHealth",
    "getLatestLedger",
    "getLedgerEntries",
    "getNetwork",
    "getVersionInfo",
    "simulateTransaction",
  ]);
  for (const m of ["sendTransaction", "sendTransactions", "submitTransaction"]) assert.equal(READ_ONLY_RPC.has(m), false);
});

test("sendTransaction is refused as a method and as a POST body", () => {
  assert.throws(() => assertReadOnlyRpcMethod("sendTransaction"), ReadOnlyViolation);
  assert.throws(() => assertReadOnlyRequest("POST", RPC, rpc("sendTransaction")), /refusing non-read RPC method sendTransaction/);
});

test("an unknown method is refused, and so is a missing or non-string method", () => {
  assert.throws(() => assertReadOnlyRequest("POST", RPC, rpc("getTransactions")), ReadOnlyViolation);
  assert.throws(() => assertReadOnlyRequest("POST", RPC, rpc(42)), ReadOnlyViolation);
  assert.throws(() => assertReadOnlyRequest("POST", RPC, { jsonrpc: "2.0", id: 1 }), /not a JSON-RPC request/);
});

test("a batch is refused if any element is a write, and an empty batch is refused", () => {
  assert.throws(() => assertReadOnlyRequest("POST", RPC, [rpc("getHealth"), rpc("sendTransaction")]), /sendTransaction/);
  assert.throws(() => assertReadOnlyRequest("POST", RPC, []), /empty JSON-RPC batch/);
  assert.throws(() => assertReadOnlyRequest("POST", RPC, [rpc("getHealth"), "x"]), /not a JSON-RPC request/);
  assert.doesNotThrow(() => assertReadOnlyRequest("POST", RPC, [rpc("getHealth"), rpc("getEvents")]));
});

test("a POST that is not JSON-RPC (Horizon-style transaction submit) is refused", () => {
  assert.throws(() => assertReadOnlyRequest("POST", "https://horizon.example.invalid/transactions", { tx: "AAAA" }), /not a JSON-RPC request/);
  assert.throws(() => assertReadOnlyRequest("POST", RPC, "{\"method\":\"getHealth\"}"), /not a JSON-RPC request/);
  assert.throws(() => assertReadOnlyRequest("POST", RPC, undefined), /not a JSON-RPC request/);
  assert.throws(() => assertReadOnlyRequest("POST", RPC, null), /not a JSON-RPC request/);
});

test("write-like method names are refused even if they were added to the exported set", () => {
  (READ_ONLY_RPC as Set<string>).add("sendTransaction");
  try {
    assert.throws(() => assertReadOnlyRpcMethod("sendTransaction"), ReadOnlyViolation);
  } finally {
    (READ_ONLY_RPC as Set<string>).delete("sendTransaction");
  }
  (READ_ONLY_RPC as Set<string>).add("getTransactions");
  try {
    assert.throws(() => assertReadOnlyRpcMethod("getTransactions"), ReadOnlyViolation, "the guard reads a frozen copy, not the Set");
  } finally {
    (READ_ONLY_RPC as Set<string>).delete("getTransactions");
  }
});

test("HTTP methods other than GET and POST, and a GET with a body, are refused", () => {
  for (const m of ["PUT", "DELETE", "PATCH", "HEAD"]) assert.throws(() => assertReadOnlyRequest(m, RPC), ReadOnlyViolation);
  assert.throws(() => assertReadOnlyRequest("GET", RPC, rpc("getHealth")), /GET with a body/);
});

test("every allowed read passes: GET, and a POST of each listed method", () => {
  assert.doesNotThrow(() => assertReadOnlyRequest("GET", "https://horizon.example.invalid/ledgers/1"));
  assert.doesNotThrow(() => assertReadOnlyRequest("get", "https://horizon.example.invalid/ledgers/1"));
  for (const m of READ_ONLY_RPC) {
    assert.equal(isReadOnlyRpcMethod(m), true);
    assert.doesNotThrow(() => assertReadOnlyRequest("POST", RPC, rpc(m)));
  }
  assert.equal(isReadOnlyRpcMethod("sendTransaction"), false);
});

test("sleep resolves after roughly the given time", async () => {
  const t0 = Date.now();
  await sleep(20);
  assert.ok(Date.now() - t0 >= 15);
});
