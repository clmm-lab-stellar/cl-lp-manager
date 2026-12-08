// LOCAL SHIM, NOT PART OF ANY PR. Upstream `utils/fetchURL` default export GETs a URL and returns parsed JSON.
// Here it goes through this project's cache-first, rate-limited client so drafts replay offline on fixtures.
import type { HttpClient } from "../../../src/net/http.ts";

let client: HttpClient | undefined;
export function setShimHttp(c: HttpClient): void {
  client = c;
}
export default async function fetchURL(url: string): Promise<any> {
  if (!client) throw new Error("fetchURL shim: call setShimHttp() first");
  return client.getJson(url);
}
export const httpGet = fetchURL;
