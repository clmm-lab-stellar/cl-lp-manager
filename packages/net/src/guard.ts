// SPDX-License-Identifier: Apache-2.0
// The one read-only guard for live HTTP in this repository (LLR-006). Every package's HTTP client calls
// `assertReadOnlyRequest` before it opens a connection, so no code path here can submit a transaction:
//   * GET without a body is allowed (Horizon, Stellar Expert, Aquarius API, DefiLlama prices are all GETs);
//   * POST is allowed only when the body is a JSON-RPC request, or a non-empty batch of them, and every
//     `method` is on READ_ONLY_RPC;
//   * any method name that looks like a write (send..., submit...) is refused even if it were listed;
//   * every other HTTP method, a GET with a body, and a POST whose body is not JSON-RPC are refused.
// The guard only inspects the request; it never touches the network.

/**
 * Stellar JSON-RPC methods this repository may call. The union of what the three packages call today:
 * lending-risk (simulateTransaction, getLedgerEntries; getHealth, getLatestLedger, getNetwork,
 * getVersionInfo were on its list before LLR-006) and dex-volume / cl-backtest (getEvents, getHealth).
 * Frozen: the guard reads this array, not the exported Set, so mutating the Set cannot widen the guard.
 */
const ALLOWED: readonly string[] = Object.freeze([
  "getEvents",
  "getHealth",
  "getLatestLedger",
  "getLedgerEntries",
  "getNetwork",
  "getVersionInfo",
  "simulateTransaction",
]);

/** Read view of the allowlist. Anything else (sendTransaction above all) is refused. */
export const READ_ONLY_RPC: ReadonlySet<string> = new Set(ALLOWED);

/** Method names that submit or sign. Refused whatever the allowlist says. */
const WRITE_LIKE = /send|submit|sign/i;

export class ReadOnlyViolation extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReadOnlyViolation";
  }
}

/** Throws ReadOnlyViolation unless `method` is a read-only Stellar JSON-RPC method. */
export function assertReadOnlyRpcMethod(method: unknown): asserts method is string {
  if (typeof method !== "string" || WRITE_LIKE.test(method) || !ALLOWED.includes(method)) {
    throw new ReadOnlyViolation(`refusing non-read RPC method ${typeof method === "string" ? method : JSON.stringify(method)}`);
  }
}

/** True when `method` passes assertReadOnlyRpcMethod. */
export function isReadOnlyRpcMethod(method: unknown): boolean {
  return typeof method === "string" && !WRITE_LIKE.test(method) && ALLOWED.includes(method);
}

/**
 * Throws ReadOnlyViolation unless the request is a plain GET or a JSON-RPC POST (single or batch) whose
 * every method is read-only. Call it before any live request; it does no I/O.
 */
export function assertReadOnlyRequest(httpMethod: string, url: string, body?: unknown): void {
  const m = httpMethod.toUpperCase();
  if (m === "GET") {
    if (body !== undefined) throw new ReadOnlyViolation(`refusing GET with a body to ${url}`);
    return;
  }
  if (m !== "POST") throw new ReadOnlyViolation(`refusing HTTP ${m} to ${url}: only GET and read-only JSON-RPC POST are allowed`);
  const calls: unknown[] = Array.isArray(body) ? body : [body];
  if (calls.length === 0) throw new ReadOnlyViolation(`refusing empty JSON-RPC batch to ${url}`);
  for (const c of calls) {
    if (c === null || typeof c !== "object" || Array.isArray(c) || !("method" in c)) {
      throw new ReadOnlyViolation(`refusing POST to ${url}: body is not a JSON-RPC request`);
    }
    assertReadOnlyRpcMethod((c as { method: unknown }).method);
  }
}
