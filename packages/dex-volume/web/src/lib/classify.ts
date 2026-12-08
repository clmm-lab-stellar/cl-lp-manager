// SPDX-License-Identifier: Apache-2.0
// Browser copy of the classic-trade counting rules in src/adapters/classicTrades.ts (issuer rule, one-leg rule
// USDC > EURC > XLM). It keys core assets by classic code:issuer instead of SAC contract id so the browser does not
// need @stellar/stellar-sdk. test/classify-web.test.ts checks it agrees with addTrade on every trade of a fixture.

export const USDC_ISSUER = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";
export const EURC_ISSUER = "GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDVXBSDP6SJY4ITNPP2";

export type CoreSymbol = "USDC" | "EURC" | "XLM";
export const CORE_ORDER: readonly CoreSymbol[] = ["USDC", "EURC", "XLM"];

/** The Horizon /trades fields the rules read. */
export interface TradeLike {
  base_account?: string | undefined;
  counter_account?: string | undefined;
  base_amount: string;
  base_asset_type: string;
  base_asset_code?: string | undefined;
  base_asset_issuer?: string | undefined;
  counter_amount: string;
  counter_asset_type: string;
  counter_asset_code?: string | undefined;
  counter_asset_issuer?: string | undefined;
}

export type Outcome = { kind: "counted"; symbol: CoreSymbol; stroops: bigint } | { kind: "issuer" } | { kind: "noCoreAsset" };

export function coreSymbol(type: string, code?: string, issuer?: string): CoreSymbol | undefined {
  if (type === "native") return "XLM";
  if (code === "USDC" && issuer === USDC_ISSUER) return "USDC";
  if (code === "EURC" && issuer === EURC_ISSUER) return "EURC";
  return undefined;
}

/** "12.3456789" (7 decimals) -> stroops. */
export function toStroops(amount: string): bigint {
  const m = /^(\d+)(?:\.(\d{1,7}))?$/.exec(amount);
  if (!m) throw new Error(`bad amount ${amount}`);
  return BigInt(m[1] ?? "0") * 10_000_000n + BigInt((m[2] ?? "").padEnd(7, "0"));
}

export function classify(t: TradeLike): Outcome {
  const issuers = [t.base_asset_issuer, t.counter_asset_issuer].filter((x): x is string => !!x);
  if ([t.base_account, t.counter_account].some((a) => !!a && issuers.includes(a))) return { kind: "issuer" };
  const base = coreSymbol(t.base_asset_type, t.base_asset_code, t.base_asset_issuer);
  const counter = coreSymbol(t.counter_asset_type, t.counter_asset_code, t.counter_asset_issuer);
  for (const sym of CORE_ORDER) {
    if (base === sym) return { kind: "counted", symbol: sym, stroops: toStroops(t.base_amount) };
    if (counter === sym) return { kind: "counted", symbol: sym, stroops: toStroops(t.counter_amount) };
  }
  return { kind: "noCoreAsset" };
}

export interface SampleSummary {
  trades: number;
  counted: number;
  issuer: number;
  noCoreAsset: number;
  stroops: Record<CoreSymbol, bigint>;
  firstLedgerCloseTime?: string | undefined;
  lastLedgerCloseTime?: string | undefined;
}

export function summarize(trades: Array<TradeLike & { ledger_close_time?: string }>): SampleSummary {
  const s: SampleSummary = { trades: 0, counted: 0, issuer: 0, noCoreAsset: 0, stroops: { USDC: 0n, EURC: 0n, XLM: 0n } };
  for (const t of trades) {
    s.trades++;
    const o = classify(t);
    if (o.kind === "counted") {
      s.counted++;
      s.stroops[o.symbol] += o.stroops;
    } else s[o.kind]++;
    const lt = t.ledger_close_time;
    if (lt) {
      if (!s.firstLedgerCloseTime || lt < s.firstLedgerCloseTime) s.firstLedgerCloseTime = lt;
      if (!s.lastLedgerCloseTime || lt > s.lastLedgerCloseTime) s.lastLedgerCloseTime = lt;
    }
  }
  return s;
}
