// SPDX-License-Identifier: Apache-2.0
// @sik/net: what the three HTTP clients share (LLR-006). Each package keeps its own client, cache or
// fixture format and request-key scheme (packages/net/README.md says why); only the read-only guard and
// helpers that were identical in all three live here.
export { READ_ONLY_RPC, ReadOnlyViolation, assertReadOnlyRequest, assertReadOnlyRpcMethod, isReadOnlyRpcMethod } from "./guard.ts";

/** Resolve after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
