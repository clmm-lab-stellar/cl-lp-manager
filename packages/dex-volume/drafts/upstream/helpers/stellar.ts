import { FetchOptions } from "../adapters/types";
import fetchURL from "../utils/fetchURL";
import coreAssets from "./coreAssets.json";

// Read-only helpers for Stellar classic (pre-Soroban) DEX data from Horizon.
// https://developers.stellar.org/docs/data/apis/horizon/api-reference/resources/trades
export const HORIZON = "https://horizon.stellar.org";

// Classic asset -> Stellar Asset Contract id, for the core assets in coreAssets.json only.
// USDC and EURC are Circle's issuers (https://www.circle.com/multi-chain-usdc/stellar).
const CORE_CLASSIC: Record<string, string> = {
  native: coreAssets.stellar.XLM,
  "USDC:GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN": coreAssets.stellar.USDC,
  "EURC:GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDVXBSDP6SJY4ITNPP2": coreAssets.stellar.EURC,
};
// When both legs are core assets, count the dollar leg, then euro, then XLM.
const CORE_PREFERENCE = [coreAssets.stellar.USDC, coreAssets.stellar.EURC, coreAssets.stellar.XLM];

type HorizonTrade = {
  paging_token: string;
  trade_type: string;
  base_account?: string;
  base_amount: string;
  base_asset_type: string;
  base_asset_code?: string;
  base_asset_issuer?: string;
  counter_account?: string;
  counter_amount: string;
  counter_asset_type: string;
  counter_asset_code?: string;
  counter_asset_issuer?: string;
};

// Trade paging tokens are "<operation id>-<index>"; the operation id (TOID) carries the ledger in its high 32 bits.
const ledgerOf = (pagingToken: string) => Number(BigInt(pagingToken.split("-")[0]) >> 32n);

// "12.3456789" -> 123456789n: Horizon amounts have 7 decimals, the same base unit as the asset contracts.
function toStroops(amount: string): bigint {
  const [whole, frac = ""] = amount.split(".");
  return BigInt(whole) * 10_000_000n + BigInt((frac + "0000000").slice(0, 7));
}

const closeTime = async (seq: number): Promise<number> =>
  Date.parse((await fetchURL(`${HORIZON}/ledgers/${seq}`)).closed_at) / 1000;

// First ledger that closed at or after `t` (unix seconds): secant steps on /ledgers/{seq} from a fixed anchor,
// then a binary search. A ledger past the network head returns 404, so a window that has not closed fails.
const ANCHOR = { sequence: 65280000, time: Date.parse("2026-11-03T06:07:19Z") / 1000 }; // ledger 65280000 close time
const SECONDS_PER_LEDGER = 5.9; // first guess only; the search below is exact
export async function ledgerAtOrAfter(t: number): Promise<number> {
  let guess = Math.round(ANCHOR.sequence + (t - ANCHOR.time) / SECONDS_PER_LEDGER);
  let lo = -1; // closed before t
  let hi = -1; // closed at or after t
  for (let i = 0; i < 12 && (lo < 0 || hi < 0); i++) {
    const c = await closeTime(guess);
    if (c < t) {
      lo = Math.max(lo, guess);
      guess = guess + Math.max(1, Math.ceil((t - c) / SECONDS_PER_LEDGER));
    } else {
      hi = hi < 0 ? guess : Math.min(hi, guess);
      guess = guess - Math.max(1, Math.ceil((c - t) / SECONDS_PER_LEDGER) + 1);
    }
  }
  if (lo < 0 || hi < 0) throw new Error(`could not find the Stellar ledger for ${t}`);
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if ((await closeTime(mid)) < t) lo = mid;
    else hi = mid;
  }
  return hi;
}

// An issuer trading its own asset (for example Circle's USDC issuer swapping USDC 1:1 into another of its
// assets) is issuance or redemption through the order book, not user trading.
function isIssuerTrade(t: HorizonTrade): boolean {
  const issuers = [t.base_asset_issuer, t.counter_asset_issuer].filter(Boolean);
  return [t.base_account, t.counter_account].some((account) => !!account && issuers.includes(account));
}

const coreId = (type: string, code?: string, issuer?: string) => CORE_CLASSIC[type === "native" ? "native" : `${code}:${issuer}`];

// Volume of every classic trade of `tradeType` closed in [startTimestamp, endTimestamp), one leg per trade:
// the core-asset leg. Trades with no core asset, and issuer trades, are skipped.
export async function getClassicTradeVolume(options: FetchOptions, tradeType: "orderbook" | "liquidity_pool") {
  const fromLedger = await ledgerAtOrAfter(options.startTimestamp);
  const toLedger = await ledgerAtOrAfter(options.endTimestamp);
  const dailyVolume = options.createBalances();
  let cursor = (BigInt(fromLedger) << 32n).toString();
  for (;;) {
    const records: HorizonTrade[] = (await fetchURL(`${HORIZON}/trades?cursor=${cursor}&order=asc&limit=200&trade_type=${tradeType}`))._embedded.records;
    for (const t of records) {
      const ledger = ledgerOf(t.paging_token);
      if (ledger < fromLedger) continue;
      if (ledger >= toLedger) return dailyVolume;
      if (t.trade_type !== tradeType) throw new Error(`Horizon returned a ${t.trade_type} trade for trade_type=${tradeType}`);
      if (isIssuerTrade(t)) continue;
      const legs = [
        { token: coreId(t.base_asset_type, t.base_asset_code, t.base_asset_issuer), amount: t.base_amount },
        { token: coreId(t.counter_asset_type, t.counter_asset_code, t.counter_asset_issuer), amount: t.counter_amount },
      ];
      const token = CORE_PREFERENCE.find((c) => legs.some((l) => l.token === c));
      if (!token) continue;
      dailyVolume.add(token, toStroops(legs.find((l) => l.token === token)!.amount).toString());
    }
    // A short page means Horizon has nothing newer yet: the window is not complete, so do not store it.
    if (records.length < 200) throw new Error(`Horizon trades end before ledger ${toLedger}`);
    cursor = records[records.length - 1].paging_token;
  }
}
