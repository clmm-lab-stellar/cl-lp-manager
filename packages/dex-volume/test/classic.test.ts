// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { addTrade, classicVolume, isIssuerTrade } from "../src/adapters/classicTrades.ts";
import { Balances } from "../src/harness/types.ts";
import { makeOptions } from "../src/harness/window.ts";
import { CORE, sacId } from "../src/stellar/assets.ts";
import { amountToStroops, cursorForLedger, ledgerAtOrAfter, ledgerOfPagingToken } from "../src/stellar/horizon.ts";
import { H, offlineCtx, seedLedgers, tok, trade, USDC_ISSUER } from "./helpers.ts";

const L0 = 65280000;
const T0 = Date.parse("2026-11-03T06:07:19Z") / 1000;

test("amountToStroops parses 7-decimal Horizon amounts exactly", () => {
  assert.equal(amountToStroops("0.0000001"), 1n);
  assert.equal(amountToStroops("12.34"), 123400000n);
  assert.equal(amountToStroops("922337203685.4775807"), 9223372036854775807n);
  assert.throws(() => amountToStroops("-1"));
  assert.throws(() => amountToStroops("1.00000001"));
});

test("paging token <-> ledger", () => {
  assert.equal(ledgerOfPagingToken("280419230799994881-0"), 65290190);
  assert.equal(ledgerOfPagingToken(tok(65267004, 7, 3)), 65267004);
  assert.equal(ledgerOfPagingToken(cursorForLedger(65267004)), 65267004);
});

test("addTrade counts one side, preferring USDC > EURC > XLM, and skips non-core pairs", () => {
  const b = new Balances("stellar");
  assert.equal(addTrade(b, trade("1-0")), "counted"); // XLM/USDC -> USDC leg
  const eurc = { counter_asset_code: "EURC", counter_asset_issuer: "GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDVXBSDP6SJY4ITNPP2", counter_amount: "2.0000000" };
  assert.equal(addTrade(b, trade("2-0", eurc)), "counted"); // XLM/EURC -> EURC leg
  assert.equal(addTrade(b, trade("3-0", { counter_asset_code: "AQUA", counter_asset_issuer: "GBNZILSTVQZ4R7IKQDGHYGY2QXL5QOFJYQMXPKWRRM5PAV7Y4M67AQUA" })), "counted"); // XLM/AQUA -> XLM leg
  const noCore = trade("4-0", {
    base_asset_type: "credit_alphanum4",
    base_asset_code: "AQUA",
    base_asset_issuer: "GBNZILSTVQZ4R7IKQDGHYGY2QXL5QOFJYQMXPKWRRM5PAV7Y4M67AQUA",
    counter_asset_code: "yXLM",
    counter_asset_issuer: "GARDNV3Q7YGT4AKSDF25LT32YSCCW4EV22Y2TV3I2PU2MMXJTEDL5T55",
  });
  assert.equal(addTrade(b, noCore), "noCoreAsset");
  // issuer of USDC on one side of a 1:1 swap into another asset: issuance/redemption, not volume
  const issuer = trade("5-0", {
    base_asset_type: "credit_alphanum4",
    base_asset_code: "USDC",
    base_asset_issuer: USDC_ISSUER,
    base_amount: "2950860.0000000",
    base_account: USDC_ISSUER,
    counter_asset_type: "credit_alphanum12",
    counter_asset_code: "USDCAllow",
    counter_asset_issuer: "GDIEXAMPLEISSUERXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
    counter_amount: "2950860.0000000",
    counter_account: "GDEWOLEXAMPLE",
  });
  assert.equal(isIssuerTrade(issuer), true);
  assert.equal(addTrade(b, issuer), "issuer");
  assert.equal(isIssuerTrade(trade("6-0", { base_account: "GAAA", counter_account: "GBBB" })), false);
  assert.deepEqual(b.getBalances(), {
    [`stellar:${CORE.XLM}`]: "100000000",
    [`stellar:${CORE.USDC}`]: "16000000",
    [`stellar:${CORE.EURC}`]: "20000000",
  });
  assert.equal(sacId({ type: "credit_alphanum4", code: "USDC", issuer: USDC_ISSUER }), CORE.USDC);
});

test("ledgerAtOrAfter returns the first ledger closing at or after t", async () => {
  const { http } = offlineCtx();
  seedLedgers(http, L0, T0, L0 - 400, L0 + 400);
  assert.equal(await ledgerAtOrAfter(http, H, T0), L0);
  assert.equal(await ledgerAtOrAfter(http, H, T0 + 1), L0 + 1);
  assert.equal(await ledgerAtOrAfter(http, H, T0 + 5 * 123), L0 + 123);
  assert.equal(await ledgerAtOrAfter(http, H, T0 - 5 * 77 - 3), L0 - 77);
});

test("classicVolume pages trades in [fromLedger, toLedger) and fails when Horizon ends early", async () => {
  const { http, ctx } = offlineCtx();
  seedLedgers(http, L0, T0, L0 - 400, L0 + 400);
  const start = T0 + 5 * 10; // ledger L0+10
  const end = T0 + 5 * 20; // ledger L0+20 (exclusive)
  // page 1: 200 trades from ledger L0+9 (outside) .. L0+15
  const page1 = [trade(tok(L0 + 9, 1)), ...Array.from({ length: 199 }, (_, i) => trade(tok(L0 + 10 + (i % 6), i + 2)))];
  const page2 = [trade(tok(L0 + 19, 1)), trade(tok(L0 + 20, 1)), ...Array.from({ length: 198 }, (_, i) => trade(tok(L0 + 21, i + 2)))];
  http.store("GET", `${H}/trades?cursor=${cursorForLedger(L0 + 10)}&order=asc&limit=200&trade_type=orderbook`, undefined, { _embedded: { records: page1 } });
  http.store("GET", `${H}/trades?cursor=${page1[199]?.paging_token}&order=asc&limit=200&trade_type=orderbook`, undefined, { _embedded: { records: page2 } });
  const res = await classicVolume(makeOptions("stellar", start, end), ctx, "orderbook");
  assert.equal(res.diagnostics?.["trades"], 199 + 1); // ledger L0+9 and L0+20.. excluded
  assert.equal(res.diagnostics?.["fromLedger"], L0 + 10);
  assert.equal(res.diagnostics?.["toLedger"], L0 + 20);
  assert.deepEqual(res.dailyVolume.getBalances(), { [`stellar:${CORE.USDC}`]: (200n * 16000000n).toString() });

  // window running past the last ingested trade -> throw rather than report a partial window
  const { http: h2, ctx: c2 } = offlineCtx();
  seedLedgers(h2, L0, T0, L0 - 400, L0 + 400);
  h2.store("GET", `${H}/trades?cursor=${cursorForLedger(L0 + 10)}&order=asc&limit=200&trade_type=orderbook`, undefined, { _embedded: { records: [trade(tok(L0 + 11, 1))] } });
  await assert.rejects(classicVolume(makeOptions("stellar", start, end), c2, "orderbook"), /ended before ledger/);
});
