// LOCAL SHIM, NOT PART OF ANY PR. Stands in for DefiLlama dimension-adapters `adapters/types.ts` so the draft
// files beside it type-check and run on this project's harness. Shape read from upstream at c0bbb1a (2026-11-03).
import type { Balances } from "../../../src/harness/types.ts";

// Upstream drafts import these types without `import type`; Node's type stripping keeps such imports, so each
// type also gets a runtime placeholder of the same name.
export const FetchOptions = undefined;
export const SimpleAdapter = undefined;

export type FetchOptions = {
  createBalances: () => Balances;
  chain: string;
  startTimestamp: number;
  endTimestamp: number;
  fromTimestamp: number;
  toTimestamp: number;
  startOfDay: number;
  dateString: string;
};

export const Dependencies = { DUNE: "dune", ALLIUM: "allium" } as const;
export type Dependencies = (typeof Dependencies)[keyof typeof Dependencies];

export type FetchResultV2 = { [key: string]: Balances | number | string | undefined };

export type SimpleAdapter = {
  version?: number;
  pullHourly?: boolean;
  fetch?: (options: FetchOptions) => Promise<FetchResultV2>;
  chains?: string[];
  start?: string;
  dependencies?: Dependencies[];
  isExpensiveAdapter?: boolean;
  doublecounted?: boolean;
  methodology?: string | Record<string, string>;
};
