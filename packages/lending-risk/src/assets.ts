// SPDX-License-Identifier: Apache-2.0
// Map a Soroban token contract (reserve asset) to its classic Stellar asset, read on-chain from the
// Stellar Asset Contract's own name(): "native" for XLM, "CODE:ISSUER" for issued assets. A Soroban
// token with no classic form has no SDEX order book and is reported as such, never guessed.
import type { SorobanReader } from "./rpc.ts";

export interface ClassicAsset {
  contract: string;
  kind: "native" | "credit" | "soroban-only";
  code: string | null;
  issuer: string | null;
  decimals: number;
}

export async function resolveAsset(r: SorobanReader, contract: string): Promise<ClassicAsset> {
  const name = await r.tryCall(contract, "name");
  const dec = Number((await r.tryCall(contract, "decimals")) ?? 7);
  if (name === "native") return { contract, kind: "native", code: "XLM", issuer: null, decimals: dec };
  if (typeof name === "string" && name.includes(":")) {
    const [code, issuer] = name.split(":");
    if (code && issuer && issuer.startsWith("G")) return { contract, kind: "credit", code, issuer, decimals: dec };
  }
  return { contract, kind: "soroban-only", code: typeof name === "string" ? name : null, issuer: null, decimals: dec };
}

/** Horizon order-book query parameters for one side of an asset. */
export function horizonAssetParams(a: ClassicAsset, prefix: string): Record<string, string> {
  if (a.kind === "native") return { [`${prefix}_asset_type`]: "native" };
  if (a.kind === "credit" && a.code && a.issuer)
    return {
      [`${prefix}_asset_type`]: a.code.length <= 4 ? "credit_alphanum4" : "credit_alphanum12",
      [`${prefix}_asset_code`]: a.code,
      [`${prefix}_asset_issuer`]: a.issuer,
    };
  throw new Error(`asset ${a.contract} has no classic form`);
}
