// SPDX-License-Identifier: Apache-2.0
// Cross-check the constant-product maths in src/amm.ts against an Aquarius pool's OWN quote (LRL-015).
// Reads the pool's reserves and fee, computes the gross USDC input that moves its price +50%, then asks
// the pool contract `estimate_swap(in, out, amount)` by simulation (read-only, never submitted).
// The asset out it quotes must equal our predicted depth to within 1 stroop.
//
//   node scripts/amm-validation.ts --mode record   # capture into fixtures/amm-validation (network)
//   node scripts/amm-validation.ts --mode replay   # recompute from the capture (no network)
import { nativeToScVal } from "@stellar/stellar-sdk";
import { cpCostToMoveUp } from "../src/amm.ts";
import { Fetcher, type Mode } from "../src/http.ts";
import { SorobanReader } from "../src/rpc.ts";

/** Aquarius USTRY/USDC constant-product pool (tokens [USTRY, USDC], read on-chain 2026-11-08). */
export const VALIDATION_POOL = "CCX2TYR4AQTPPMTZOIMP3YIBHAYLLSTXVP47PAGTL753PCQFSKV32MIA";
export const VALIDATION_DIR = new URL("../fixtures/amm-validation", import.meta.url).pathname;

export interface AmmValidation {
  pool: string;
  tokens: string[];
  reservesStroops: [string, string];
  feeBps: number;
  spotPrice: number;
  targetPrice: number;
  predictedInStroops: string;
  predictedOutStroops: number;
  contractOutStroops: string;
  diffStroops: number;
  ledger: number;
}

export async function validate(mode: Mode): Promise<AmmValidation> {
  const fetcher = new Fetcher({ mode, fixtureDir: VALIDATION_DIR, minGapMs: 500, retries: 4 });
  const r = new SorobanReader(fetcher);
  const tokens = (await r.call(VALIDATION_POOL, "get_tokens")) as string[];
  const res = (await r.call(VALIDATION_POOL, "get_reserves")) as bigint[];
  const feeBps = (await r.call(VALIDATION_POOL, "get_fee_fraction")) as number;
  const x = Number(res[0]) / 1e7; // USTRY (asset, index 0)
  const y = Number(res[1]) / 1e7; // USDC (quote, index 1)
  const spot = y / x;
  const target = spot * 1.5;
  const move = cpCostToMoveUp(x, y, feeBps / 10_000, target);
  const amountIn = BigInt(Math.round(move.cost * 1e7));
  const out = (await r.call(VALIDATION_POOL, "estimate_swap", [
    nativeToScVal(1, { type: "u32" }),
    nativeToScVal(0, { type: "u32" }),
    nativeToScVal(amountIn, { type: "u128" }),
  ])) as bigint;
  const predictedOut = move.depth * 1e7;
  return {
    pool: VALIDATION_POOL,
    tokens,
    reservesStroops: [String(res[0]), String(res[1])],
    feeBps,
    spotPrice: spot,
    targetPrice: target,
    predictedInStroops: amountIn.toString(),
    predictedOutStroops: predictedOut,
    contractOutStroops: out.toString(),
    diffStroops: Math.abs(Number(out) - predictedOut),
    ledger: r.latestLedger,
  };
}

if (import.meta.main) {
  const i = process.argv.indexOf("--mode");
  const mode = (i >= 0 ? process.argv[i + 1] : "replay") as Mode;
  const v = await validate(mode);
  console.log(JSON.stringify(v, null, 2));
}
