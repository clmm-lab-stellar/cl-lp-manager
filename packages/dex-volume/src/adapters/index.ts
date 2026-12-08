// SPDX-License-Identifier: Apache-2.0
import type { SimpleAdapter } from "../harness/types.ts";
import { phoenix } from "./phoenix.ts";
import { sdex } from "./sdex.ts";
import { stellarAmm } from "./stellarAmm.ts";
import { stellarBroker } from "./stellarBroker.ts";
import { sushiStellar } from "./sushiStellar.ts";

export const ADAPTERS: Record<string, SimpleAdapter> = Object.fromEntries(
  [sdex, stellarAmm, sushiStellar, phoenix, stellarBroker].map((a) => [a.slug, a]),
);

export function getAdapter(slug: string): SimpleAdapter {
  const a = ADAPTERS[slug];
  if (!a) throw new Error(`unknown adapter ${slug}; known: ${Object.keys(ADAPTERS).join(", ")}`);
  return a;
}
