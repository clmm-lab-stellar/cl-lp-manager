// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { test } from "node:test";
import { nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { addPhoenixSwap, assemblePhoenixSwaps, decodePhoenixFactoryEvent } from "../src/adapters/phoenix.ts";
import { addSushiSwap, decodeSushiFactoryEvent, decodeSushiSwap } from "../src/adapters/sushiStellar.ts";
import { chunk } from "../src/adapters/soroban.ts";
import { Balances } from "../src/harness/types.ts";
import { CORE } from "../src/stellar/assets.ts";
import { decodeScVal } from "../src/stellar/expert.ts";
import { stringXdr, symbolXdr } from "../src/stellar/rpc.ts";

// Real body of the Sushi factory's first pool_created event (Stellar Expert id 264086281923686401-0000, 2026-03-03).
const POOL_CREATED_XDR =
  "AAAAEQAAAAEAAAAGAAAADwAAAANmZWUAAAAAAwAAC7gAAAAPAAAADHBvb2xfYWRkcmVzcwAAABIAAAABo6EfhoVFk5viOWrGgaJXOip0dVXyhCJjzAFNiInP4wMAAAAPAAAABnNlbmRlcgAAAAAAEgAAAAH2qKjDjWz71Dut10ZBTL+vn0NH3viK5Hy92gYqUawX0wAAAA8AAAAMdGlja19zcGFjaW5nAAAABAAAADwAAAAPAAAABnRva2VuMAAAAAAAEgAAAAEltPzYWa7C+mNIQ4xImzw8EMmLbSG+T9PLMMtolT75dwAAAA8AAAAGdG9rZW4xAAAAAAASAAAAAa3vzlmu5Slo92Bh1JTCUlt1ZZ+kKWpl9JnvKeVkd+SW";
const XLM_USDC_POOL = "CCR2CH4GQVCZHG7CHFVMNANCK45CU5DVKXZIIITDZQAU3CEJZ7RQH2MQ";

test("topic encodings: Sushi uses Symbol, Phoenix uses String", () => {
  assert.equal(symbolXdr("swap"), "AAAADwAAAARzd2Fw"); // as seen in Sushi pool event topicsXdr
  assert.equal(stringXdr("swap"), "AAAADgAAAARzd2Fw"); // as seen in Phoenix pool event topicsXdr
});

test("Sushi factory pool_created decodes to pool + tokens", () => {
  const p = decodeSushiFactoryEvent(["pool_created"], decodeScVal(POOL_CREATED_XDR));
  assert.deepEqual(p, { pool: XLM_USDC_POOL, token0: CORE.XLM, token1: CORE.USDC });
  assert.equal(decodeSushiFactoryEvent(["pool_upgraded"], {}), undefined);
});

function sushiSwapXdr(amount0: bigint, amount1: bigint): string {
  const v = nativeToScVal(
    { amount0, amount1, liquidity: 1n, recipient: XLM_USDC_POOL, sender: XLM_USDC_POOL, sqrt_price_x96: 1n, tick: -1 },
    { type: { amount0: ["symbol", "i128"], amount1: ["symbol", "i128"], liquidity: ["symbol", "u128"], recipient: ["symbol", "address"], sender: ["symbol", "address"], sqrt_price_x96: ["symbol", "u256"], tick: ["symbol", "i32"] } },
  );
  return v.toXDR("base64");
}

test("Sushi swap: signed amounts, core leg absolute value", () => {
  const s = decodeSushiSwap({ value: sushiSwapXdr(15236223867n, -2475483665n) });
  assert.deepEqual(s, { amount0: 15236223867n, amount1: -2475483665n });
  const b = new Balances("stellar");
  const pool = { pool: XLM_USDC_POOL, createdTs: 0, token0: CORE.XLM, token1: CORE.USDC };
  assert.equal(addSushiSwap(b, pool, s), true);
  assert.deepEqual(b.getBalances(), { [`stellar:${CORE.USDC}`]: "2475483665" });
  const other = { pool: XLM_USDC_POOL, createdTs: 0, token0: "CA_OTHER_A", token1: "CA_OTHER_B" };
  assert.equal(addSushiSwap(b, other, s), false);
  assert.throws(() => decodeSushiSwap({ value: nativeToScVal({ x: 1n }, { type: { x: ["symbol", "i128"] } }).toXDR("base64") }));
});

function phxEvent(tx: string, contractId: string, field: string, value: xdr.ScVal) {
  return { contractId, txHash: tx, topic: [stringXdr("swap"), stringXdr(field)], value: value.toXDR("base64") };
}
const addr = (a: string): xdr.ScVal => nativeToScVal(a, { type: "address" });
const i128 = (n: bigint): xdr.ScVal => nativeToScVal(n, { type: "i128" });
const PHX_POOL = "CBHCRSVX3ZZ7EGTSYMKPEFGZNWRVCSESQR3UABET4MIW52N4EVU6BIZX";

function phxSwap(tx: string, sell: string, offer: bigint, buy: string, ret: bigint) {
  return [
    phxEvent(tx, PHX_POOL, "sender", addr(PHX_POOL)),
    phxEvent(tx, PHX_POOL, "sell_token", addr(sell)),
    phxEvent(tx, PHX_POOL, "offer_amount", i128(offer)),
    phxEvent(tx, PHX_POOL, "actual received amount", i128(offer)),
    phxEvent(tx, PHX_POOL, "buy_token", addr(buy)),
    phxEvent(tx, PHX_POOL, "return_amount", i128(ret)),
    phxEvent(tx, PHX_POOL, "spread_amount", i128(1n)),
    phxEvent(tx, PHX_POOL, "referral_fee_amount", i128(0n)),
  ];
}

test("Phoenix swaps are re-assembled from per-field events, two swaps in one tx stay separate", () => {
  const evs = [...phxSwap("tx1", CORE.XLM, 122095507n, CORE.USDC, 19896410n), ...phxSwap("tx1", CORE.USDC, 5000000n, CORE.XLM, 30000000n), ...phxSwap("tx2", CORE.XLM, 10n, CORE.USDC, 2n)];
  const swaps = assemblePhoenixSwaps(evs);
  assert.equal(swaps.length, 3);
  assert.deepEqual(swaps[0], { pool: PHX_POOL, txHash: "tx1", sellToken: CORE.XLM, offerAmount: 122095507n, buyToken: CORE.USDC, returnAmount: 19896410n });
  const b = new Balances("stellar");
  for (const s of swaps) assert.equal(addPhoenixSwap(b, s), true);
  // USDC preferred: bought 19896410 + sold 5000000 + bought 2
  assert.deepEqual(b.getBalances(), { [`stellar:${CORE.USDC}`]: (19896410n + 5000000n + 2n).toString() });
});

test("Phoenix: an incomplete swap throws instead of being dropped", () => {
  const evs = phxSwap("tx1", CORE.XLM, 1n, CORE.USDC, 1n).filter((_, i) => i !== 5); // drop return_amount
  assert.throws(() => assemblePhoenixSwaps(evs), /missing return_amount/);
});

test("Phoenix factory create event", () => {
  assert.deepEqual(decodePhoenixFactoryEvent(["create", "liquidity_pool"], PHX_POOL), { pool: PHX_POOL });
  assert.equal(decodePhoenixFactoryEvent(["Factory", "Updated Config"], {}), undefined);
});

test("chunk", () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5, 6], 5), [[1, 2, 3, 4, 5], [6]]);
});
