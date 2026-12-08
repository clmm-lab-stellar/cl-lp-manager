// SPDX-License-Identifier: Apache-2.0
// DLA-019: factory pool discovery when Stellar Expert refuses (HTTP 402 since 2026-11-08) or is absent offline.
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { nativeToScVal } from "@stellar/stellar-sdk";
import { expertUnavailable, factoryEvents, ledgerOfEventId, factoryPools, loadPoolSnapshot, type PoolSnapshot } from "../src/adapters/soroban.ts";
import { decodeSushiFactoryEvent, SUSHI_FACTORY } from "../src/adapters/sushiStellar.ts";
import { CacheMiss, HttpError } from "../src/net/http.ts";
import { symbolXdr } from "../src/stellar/rpc.ts";
import { offlineCtx, RPC, SE } from "./helpers.ts";

// Real body of the Sushi factory's first pool_created event (Stellar Expert id 264086281923686401-0000, 2026-03-03).
const POOL_CREATED_XDR =
  "AAAAEQAAAAEAAAAGAAAADwAAAANmZWUAAAAAAwAAC7gAAAAPAAAADHBvb2xfYWRkcmVzcwAAABIAAAABo6EfhoVFk5viOWrGgaJXOip0dVXyhCJjzAFNiInP4wMAAAAPAAAABnNlbmRlcgAAAAAAEgAAAAH2qKjDjWz71Dut10ZBTL+vn0NH3viK5Hy92gYqUawX0wAAAA8AAAAMdGlja19zcGFjaW5nAAAABAAAADwAAAAPAAAABnRva2VuMAAAAAAAEgAAAAEltPzYWa7C+mNIQ4xImzw8EMmLbSG+T9PLMMtolT75dwAAAA8AAAAGdG9rZW4xAAAAAAASAAAAAa3vzlmu5Slo92Bh1JTCUlt1ZZ+kKWpl9JnvKeVkd+SW";
const XLM_USDC_POOL = "CCR2CH4GQVCZHG7CHFVMNANCK45CU5DVKXZIIITDZQAU3CEJZ7RQH2MQ";
const OTHER_POOL = "CBHCRSVX3ZZ7EGTSYMKPEFGZNWRVCSESQR3UABET4MIW52N4EVU6BIZX";

function snapshot(dir: string, over: Partial<PoolSnapshot> = {}): PoolSnapshot {
  const s: PoolSnapshot = {
    factory: SUSHI_FACTORY,
    source: `${SE}/contract/${SUSHI_FACTORY}/events?order=asc&limit=200`,
    fetchedAt: "2026-11-03T22:01:31.837Z",
    coveredThroughLedger: 1000,
    events: [
      { id: "1-0", ts: 1_772_571_119, topics: ["pool_created"], bodyXdr: POOL_CREATED_XDR },
      { id: "2-0", ts: 1_793_700_000, topics: ["pool_upgraded"], bodyXdr: nativeToScVal(1).toXDR("base64") },
      // After the coverage bound (ledger 1200 > 1000): must be ignored, the RPC delta returns it instead.
      { id: `${(1200n << 32n) | 4096n}-0`, ts: 1_793_700_100, topics: ["pool_created"], bodyXdr: poolCreatedBody(OTHER_POOL) },
    ],
    ...over,
  };
  writeFileSync(join(dir, `${s.factory}.json`), JSON.stringify(s));
  return s;
}

function poolCreatedBody(pool: string): string {
  return nativeToScVal(
    { fee: 3000, pool_address: pool, sender: pool, tick_spacing: 60, token0: pool, token1: XLM_USDC_POOL },
    { type: { fee: ["symbol", "u32"], pool_address: ["symbol", "address"], sender: ["symbol", "address"], tick_spacing: ["symbol", "i32"], token0: ["symbol", "address"], token1: ["symbol", "address"] } },
  ).toXDR("base64");
}

function seedFactoryRpc(http: ReturnType<typeof offlineCtx>["http"], s: number, e: number, events: unknown[]): void {
  const body = {
    jsonrpc: "2.0",
    id: 1,
    method: "getEvents",
    params: { startLedger: s, endLedger: e, filters: [{ type: "contract", contractIds: [SUSHI_FACTORY] }], pagination: { limit: 1000 } },
  };
  http.store("POST", RPC, body, { result: { events, latestLedger: e } });
}

test("ledgerOfEventId reads the ledger from a TOID event id (Stellar Expert and RPC formats)", () => {
  assert.equal(ledgerOfEventId("264086281923686401-0000"), 61487379);
  assert.equal(ledgerOfEventId("0264086281923686401-0000000001"), 61487379);
  assert.throws(() => ledgerOfEventId("x-1"));
});

test("expertUnavailable: 401/402/403 and an offline cache miss on Stellar Expert fall back; other errors do not", () => {
  assert.equal(expertUnavailable(new HttpError(`${SE}/x`, 402, "Payment Required"), SE), true);
  assert.equal(expertUnavailable(new HttpError(`${SE}/x`, 403, ""), SE), true);
  assert.equal(expertUnavailable(new HttpError(`${SE}/x`, 500, ""), SE), false);
  assert.equal(expertUnavailable(new CacheMiss(`${SE}/contract/x/events`), SE), true);
  assert.equal(expertUnavailable(new CacheMiss(`${RPC}`), SE), false);
  assert.equal(expertUnavailable(new Error("boom"), SE), false);
});

test("loadPoolSnapshot returns undefined when no snapshot exists", () => {
  assert.equal(loadPoolSnapshot(mkdtempSync(join(tmpdir(), "dla-reg-")), SUSHI_FACTORY), undefined);
});

test("snapshot only: window ends before the snapshot's coverage, no RPC call, events after untilTs dropped", async () => {
  const { ctx } = offlineCtx();
  const dir = mkdtempSync(join(tmpdir(), "dla-reg-"));
  snapshot(dir);
  const res = await factoryEvents({ ...ctx, poolRegistryDir: dir }, SUSHI_FACTORY, 1_780_000_000, 900);
  assert.equal(res.source, "registry-snapshot");
  assert.deepEqual(res.events.map((e) => e.topics[0]), ["pool_created"]);
});

test("snapshot + RPC delta: factory events after the snapshot come from getEvents; failed calls are dropped", async () => {
  const { ctx, http } = offlineCtx();
  const dir = mkdtempSync(join(tmpdir(), "dla-reg-"));
  snapshot(dir);
  const ev = (id: string, ledger: number, ok: boolean, pool: string) => ({
    type: "contract",
    ledger,
    ledgerClosedAt: "2026-11-06T00:00:00Z",
    contractId: SUSHI_FACTORY,
    id,
    txHash: "00",
    inSuccessfulContractCall: ok,
    topic: [symbolXdr("pool_created")],
    value: poolCreatedBody(pool),
  });
  seedFactoryRpc(http, 1001, 1500, [ev("0001", 1200, true, OTHER_POOL), ev("0002", 1300, false, XLM_USDC_POOL)]);
  const c = { ...ctx, poolRegistryDir: dir };
  const res = await factoryEvents(c, SUSHI_FACTORY, 1_800_000_000, 1500);
  assert.equal(res.source, "registry-snapshot+rpc");
  assert.equal(res.events.length, 3);
  const pools = await factoryPools(c, SUSHI_FACTORY, 1_800_000_000, 1500, decodeSushiFactoryEvent);
  assert.deepEqual(pools.pools.map((p) => p.pool), [XLM_USDC_POOL, OTHER_POOL]);
  assert.equal(pools.source, "registry-snapshot+rpc");
});

test("Stellar Expert unavailable and no snapshot: throws naming DLA-019", async () => {
  const { ctx } = offlineCtx();
  const dir = mkdtempSync(join(tmpdir(), "dla-reg-"));
  await assert.rejects(factoryEvents({ ...ctx, poolRegistryDir: dir }, SUSHI_FACTORY, 1_800_000_000, 1500), /DLA-019/);
});

test("Stellar Expert reachable (cached): its events are used and no snapshot is needed", async () => {
  const { ctx, http } = offlineCtx();
  http.store("GET", `${SE}/contract/${SUSHI_FACTORY}/events?order=asc&limit=200`, undefined, {
    _embedded: { records: [{ id: "1-0", ts: 1_772_571_119, contract: SUSHI_FACTORY, topics: ["pool_created"], topicsXdr: [], bodyXdr: POOL_CREATED_XDR, paging_token: "1-0" }] },
  });
  const res = await factoryEvents({ ...ctx, poolRegistryDir: mkdtempSync(join(tmpdir(), "dla-reg-")) }, SUSHI_FACTORY, 1_800_000_000, 1500);
  assert.equal(res.source, "stellar-expert");
  assert.equal(res.events.length, 1);
});
