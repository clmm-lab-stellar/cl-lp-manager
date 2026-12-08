// SPDX-License-Identifier: Apache-2.0
// Classic asset <-> Stellar Asset Contract (SAC) id mapping, and the "core asset" allowlist.
// DefiLlama prices Stellar assets by SAC contract id (see SPEC.md §2, upstream helpers/coreAssets.json).
import { Asset, Networks } from "@stellar/stellar-sdk";

export const USDC_ISSUER = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN"; // Circle USDC [S: stellar.toml centre.io; upstream coreAssets]
export const EURC_ISSUER = "GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDVXBSDP6SJY4ITNPP2"; // Circle EURC

/**
 * Upstream `helpers/coreAssets.json` → `stellar` at dimension-adapters c0bbb1a (2026-11-03).
 * A test checks that these equal the SAC ids derived from the classic assets below.
 */
export const CORE = {
  XLM: "CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA",
  USDC: "CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75",
  EURC: "CDTKPWPLOURQA2SGTKTUQOWRCBZEORB4BWBOMJ3D3ZTQQSGE5F6JBQLV",
} as const;

export type CoreSymbol = keyof typeof CORE;
/** Preference when both sides of a trade are core assets: dollar side first, then euro, then XLM. */
export const CORE_PREFERENCE: readonly string[] = [CORE.USDC, CORE.EURC, CORE.XLM];
const CORE_SET = new Set<string>(Object.values(CORE));

export function isCore(contractId: string): boolean {
  return CORE_SET.has(contractId);
}

export interface HorizonAssetFields {
  type: string; // native | credit_alphanum4 | credit_alphanum12
  code?: string | undefined;
  issuer?: string | undefined;
}

const sacCache = new Map<string, string>();

/** "native" or "CODE:ISSUER" */
export function classicKey(a: HorizonAssetFields): string {
  if (a.type === "native") return "native";
  if (!a.code || !a.issuer) throw new Error(`malformed asset ${JSON.stringify(a)}`);
  return `${a.code}:${a.issuer}`;
}

export function sacId(a: HorizonAssetFields): string {
  const k = classicKey(a);
  let id = sacCache.get(k);
  if (!id) {
    const asset = k === "native" ? Asset.native() : new Asset(a.code as string, a.issuer as string);
    id = asset.contractId(Networks.PUBLIC);
    sacCache.set(k, id);
  }
  return id;
}

/** Given two legs (token id, amount), choose the core leg, or undefined when neither side is a core asset. */
export function pickCoreLeg<T extends { token: string }>(a: T, b: T): T | undefined {
  for (const pref of CORE_PREFERENCE) {
    if (a.token === pref) return a;
    if (b.token === pref) return b;
  }
  return undefined;
}
