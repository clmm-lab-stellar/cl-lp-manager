// LOCAL SHIM, NOT PART OF ANY PR. This project has no Dune access (no account, no key): Dune-backed drafts
// type-check here but cannot run. See drafts/README.md.
import type { FetchOptions } from "../adapters/types";
export async function queryDuneSql(_options: FetchOptions, _query: string): Promise<any[]> {
  throw new Error("queryDuneSql is not available locally (DLA-010)");
}
