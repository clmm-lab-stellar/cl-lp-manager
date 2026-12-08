<!-- SPDX-License-Identifier: Apache-2.0 -->
# @sik/net

The read-only guard shared by every HTTP client in this repository (LLR-006, milestone M4). No I/O of its own.

## What is here

- `READ_ONLY_RPC`: the Stellar JSON-RPC methods this repository may call: `getEvents`, `getHealth`, `getLatestLedger`, `getLedgerEntries`, `getNetwork`, `getVersionInfo`, `simulateTransaction`. This is what the three packages call today plus the four extra read methods lending-risk already listed. The guard checks a frozen copy, so changing the exported Set at runtime does not let more methods through.
- `assertReadOnlyRequest(httpMethod, url, body)`: throws `ReadOnlyViolation` unless the request is:
  - a GET with no body, or
  - a POST whose body is one JSON-RPC request, or a non-empty batch of them, where every `method` is on the list.
  
  Method names that contain `send`, `submit` or `sign` are refused even if someone adds them to the list. Every other case is refused too: PUT, DELETE and other HTTP methods, a GET with a body, and a POST whose body is not JSON-RPC, such as a Horizon `POST /transactions`.
- `assertReadOnlyRpcMethod(method)`, `isReadOnlyRpcMethod(method)`: the same check for one method name.
- `sleep(ms)`: the same in all three clients before LLR-006.

## Who calls the guard, and where

| Client | Call site | When |
|---|---|---|
| `packages/lending-risk/src/http.ts` `Fetcher` | `postJsonRpc` (method name) and `live()` (whole request) | before fixture or memo lookup for RPC; before any socket in every mode |
| `packages/dex-volume/src/net/http.ts` `HttpClient` | `liveFetch()` | after a cache miss, before the throttle and `fetch`; also covers `uncached()` |
| `packages/cl-backtest/src/util/http.ts` `fetchJson` | after the cache lookup | before the throttle and `fetch` |
| `packages/cl-backtest/src/data/stellar.ts` `simulateView` | before `rpc.Server.simulateTransaction` | checks the method name only, because the SDK builds the wire body |

Tests that show a write or an unknown method is refused before `fetch` runs, with `globalThis.fetch` replaced by a counter: `packages/*/test/readonly-guard.test.ts`. The guard's own tests: `packages/net/test/guard.test.ts`.

## What is deliberately not shared

Each package keeps its own client, its own on-disk fixture or cache format and its own request-key scheme. A shared key would change the name of every recorded fixture, and fixtures are never re-keyed or re-recorded by hand (DT-09).

| Package | Modes | On disk | Key | Pacing |
|---|---|---|---|---|
| lending-risk | live / record / replay | `<fixtureDir>/<key>.json`, `{key,url,body,capturedAt,status,response}` | first 32 hex of sha256(`url` + `\n` + JSON body); RPC uses `rpc:<method>` + params, so the endpoint does not matter | 500 ms per host, 2 retries, in-run memo |
| dex-volume | live / offline | `<cacheDir>/<2 hex>/<key>.json.gz`, gzipped `{request,fetchedAt,status,body}` | sha256(`METHOD url\nbody`) | one queue for all hosts, 550 ms apart, 6 retries |
| cl-backtest | cache optional | `<cacheDir>/<key>.json`, `{url,method,body,fetchedAt,response}` | sha256(`METHOD url body`) | 600 ms per host, 7 retries |

The happy-eyeballs connect timeout also differs: 5,000 ms in lending-risk, 10,000 ms in dex-volume, Node's default in cl-backtest. It is left as it is.

## Not covered by the guard

- `packages/cl-backtest/scripts/testnet-vault.ts` signs and submits transactions on **testnet** through the SDK, as the retired vault script always has (TESTNET ONLY, gate G-VALUE). It does not go through any of the clients above.
- `simulateView` uses the SDK's `rpc.Server`. Only the method name is checked, not the bytes the SDK sends.
- The web apps' `fetch` of their own static demo data.
