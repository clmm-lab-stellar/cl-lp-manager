// SPDX-License-Identifier: Apache-2.0
// DLA-022: the dashboard's browser classifier (web/src/lib/classify.ts) must count exactly what the adapters count.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import { classify, summarize, toStroops } from "../web/src/lib/classify.ts";
import { addTrade } from "../src/adapters/classicTrades.ts";
import { Balances } from "../src/harness/types.ts";
import { CORE } from "../src/stellar/assets.ts";
import type { HorizonTrade } from "../src/stellar/horizon.ts";
import { PROJECT_ROOT } from "../src/cli.ts";

function* walk(d: string): Generator<string> {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (p.endsWith(".json.gz")) yield p;
  }
}

function fixtureTrades(set: string): HorizonTrade[] {
  const out: HorizonTrade[] = [];
  for (const f of walk(join(PROJECT_ROOT, "fixtures", set, "http"))) {
    const j = JSON.parse(gunzipSync(readFileSync(f)).toString("utf8")) as { request: { url: string }; body: { _embedded?: { records?: HorizonTrade[] } } };
    if (!j.request.url.includes("/trades?")) continue;
    out.push(...(j.body._embedded?.records ?? []));
  }
  return out;
}

const SYMBOL_BY_SAC: Record<string, string> = { [CORE.USDC]: "USDC", [CORE.EURC]: "EURC", [CORE.XLM]: "XLM" };

test("toStroops matches Horizon amount parsing", () => {
  assert.equal(toStroops("1"), 10_000_000n);
  assert.equal(toStroops("0.0000001"), 1n);
  assert.equal(toStroops("123.45"), 1_234_500_000n);
  assert.throws(() => toStroops("-1"));
});

test("browser classifier equals addTrade on every recorded trade (fixture hour-2026-11-02T12)", () => {
  const trades = fixtureTrades("hour-2026-11-02T12");
  // 42,800 records on the recorded pages (the window's 42,721 trades plus the records past each edge). The dashboard's
  // live-sample page quotes this number; keep the two in sync.
  assert.equal(trades.length, 42_800);
  const tally = { counted: 0, issuer: 0, noCoreAsset: 0 };
  for (const t of trades) {
    const b = new Balances("stellar");
    const want = addTrade(b, t);
    const got = classify(t);
    assert.equal(got.kind, want, `trade ${t.id}`);
    tally[want]++;
    if (got.kind === "counted") {
      const entries = b.entries();
      if (entries.length === 0) {
        // Balances ignores zero adds: a counted trade whose core leg rounds to 0 stroops.
        assert.equal(got.stroops, 0n, `trade ${t.id}: empty balances but non-zero leg`);
        continue;
      }
      assert.equal(entries.length, 1);
      const [sac, amount] = entries[0] as [string, bigint];
      assert.equal(got.symbol, SYMBOL_BY_SAC[sac], `trade ${t.id} leg`);
      assert.equal(got.stroops, amount, `trade ${t.id} amount`);
    }
  }
  // Same outcome counts as the recorded diagnostics (SDEX 3,256/207/70 + AMM 2,671/36,517/0), allowing for
  // pages that straddle the window edges (the fixture also holds the first record past toLedger).
  assert.ok(tally.issuer >= 70 && tally.counted >= 3256 + 2671 && tally.noCoreAsset >= 207 + 36517, JSON.stringify(tally));
});

test("summarize totals the core legs and the time span", () => {
  const s = summarize([
    { base_amount: "10", base_asset_type: "native", counter_amount: "1.6", counter_asset_type: "credit_alphanum4", counter_asset_code: "USDC", counter_asset_issuer: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN", ledger_close_time: "2026-11-08T00:00:05Z" },
    { base_amount: "3", base_asset_type: "native", counter_amount: "4", counter_asset_type: "credit_alphanum4", counter_asset_code: "AQUA", counter_asset_issuer: "GBNZILSTVQZ4R7IKQDGHYGY2QXL5QOFJYQMXPKWRRM5PAV7Y4M67AQUA", ledger_close_time: "2026-11-08T00:00:00Z" },
  ]);
  assert.deepEqual({ ...s, stroops: { ...s.stroops } }, {
    trades: 2,
    counted: 2,
    issuer: 0,
    noCoreAsset: 0,
    stroops: { USDC: 16_000_000n, EURC: 0n, XLM: 30_000_000n },
    firstLedgerCloseTime: "2026-11-08T00:00:00Z",
    lastLedgerCloseTime: "2026-11-08T00:00:05Z",
  });
});
