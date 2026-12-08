// SPDX-License-Identifier: Apache-2.0
// Stellar Expert public explorer API (read-only, no key). Used for factory event history (pool discovery,
// as upstream's sushi-stellar TVL adapter does) and as the independent cross-check source.
import { scValToNative, xdr } from "@stellar/stellar-sdk";
import type { HttpClient } from "../net/http.ts";

export interface ExpertEvent {
  id: string;
  ts: number;
  contract: string;
  topics: unknown[];
  topicsXdr: string[];
  bodyXdr: string;
  paging_token: string;
}

interface ExpertPage<T> {
  _embedded: { records: T[] };
}

/** All events of a contract, oldest first. `untilTs` (unix s) stops paging once events pass it. */
export async function contractEvents(http: HttpClient, base: string, contract: string, untilTs?: number): Promise<ExpertEvent[]> {
  const out: ExpertEvent[] = [];
  let cursor = "";
  for (let page = 0; page < 200; page++) {
    const url = `${base}/contract/${contract}/events?order=asc&limit=200${cursor ? `&cursor=${cursor}` : ""}`;
    const res = await http.getJson<ExpertPage<ExpertEvent>>(url);
    const recs = res._embedded.records;
    for (const r of recs) {
      if (untilTs !== undefined && r.ts >= untilTs) return out;
      out.push(r);
    }
    const last = recs[recs.length - 1];
    if (!last || recs.length < 200) break;
    cursor = last.paging_token;
  }
  return out;
}

export function decodeScVal(b64: string): unknown {
  return scValToNative(xdr.ScVal.fromXDR(b64, "base64"));
}
