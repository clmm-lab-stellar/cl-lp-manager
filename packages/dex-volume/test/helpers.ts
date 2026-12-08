// SPDX-License-Identifier: Apache-2.0
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HttpClient } from "../src/net/http.ts";
import type { HarnessContext } from "../src/harness/types.ts";
import type { HorizonTrade } from "../src/stellar/horizon.ts";

export const H = "https://horizon.test";
export const RPC = "https://rpc.test";
export const SE = "https://expert.test";

export function offlineCtx(): { ctx: HarnessContext; http: HttpClient } {
  const http = new HttpClient({ cacheDir: mkdtempSync(join(tmpdir(), "dla-test-")), mode: "offline" });
  return { http, ctx: { http, horizonUrl: H, rpcUrl: RPC, stellarExpertUrl: SE } };
}

export const USDC_ISSUER = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";

export function trade(id: string, over: Partial<HorizonTrade> = {}): HorizonTrade {
  return {
    id,
    paging_token: id,
    ledger_close_time: "2026-11-02T12:00:00Z",
    trade_type: "orderbook",
    base_amount: "10.0000000",
    base_asset_type: "native",
    counter_amount: "1.6000000",
    counter_asset_type: "credit_alphanum4",
    counter_asset_code: "USDC",
    counter_asset_issuer: USDC_ISSUER,
    ...over,
  };
}

/** paging token for (ledger, tx, op, index) */
export function tok(ledger: number, n = 1, index = 0): string {
  return `${((BigInt(ledger) << 32n) | (BigInt(n) << 12n) | 1n).toString()}-${index}`;
}

/** Seed /ledgers/{seq} for a run of ledgers with fixed 5 s spacing starting at t0 for ledger l0. */
export function seedLedgers(http: HttpClient, l0: number, t0: number, from: number, to: number): void {
  for (let s = from; s <= to; s++) {
    http.store("GET", `${H}/ledgers/${s}`, undefined, { sequence: s, closed_at: new Date((t0 + (s - l0) * 5) * 1000).toISOString() });
  }
}
