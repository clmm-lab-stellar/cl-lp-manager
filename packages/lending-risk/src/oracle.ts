// SPDX-License-Identifier: Apache-2.0
// Resolve a pool's oracle: classify the contract by its exported function set, read the parameters
// that govern price trust (base, decimals, staleness window, feed cadence, source count, per-asset
// deviation bound). The classification and every value come from the oracle contract itself.
import type { SorobanReader } from "./rpc.ts";
import type { OracleResolution } from "./types.ts";

// The Blend oracle-aggregator interface [P: blend-capital/oracle-aggregator, yieldblox fork; observed].
const AGG_FNS = ["oracles", "asset_configs", "max_age", "lastprice", "base"];
// Reflector / ReflectorPulse SEP-40 [P: reflector-network/reflector-contract; observed version()==7].
const REFLECTOR_FNS = ["prices", "lastprice", "resolution", "last_timestamp", "version"];

export async function resolveOracle(r: SorobanReader, oracle: string): Promise<OracleResolution> {
  const spec = await r.functions(oracle);
  const fns = new Set(spec?.functions ?? []);
  const notes: string[] = [];
  const base: OracleResolution = {
    oracle,
    kind: "unknown",
    wasmHash: spec?.wasmHash ?? null,
    baseAsset: null,
    decimals: null,
    maxAgeSeconds: null,
    resolutionSeconds: null,
    sourceCount: null,
    crossSourceMedian: null,
    perAsset: {},
    notes,
  };

  const isAgg = AGG_FNS.every((f) => fns.has(f)) && fns.has("asset_configs");
  const isReflector = REFLECTOR_FNS.every((f) => fns.has(f));

  if (isAgg) {
    base.kind = "blend-oracle-aggregator";
    base.baseAsset = assetAddr(await r.tryCall(oracle, "base"));
    base.decimals = num(await r.tryCall(oracle, "decimals"));
    base.maxAgeSeconds = num(await r.tryCall(oracle, "max_age"));
    // The aggregator interface was recognised, and it prices each asset from one source [P], so "no
    // median" is a reading of this contract's logic, not an assumption.
    base.crossSourceMedian = false;
    const oracles = (await r.tryCall(oracle, "oracles")) as { resolution?: number }[] | undefined;
    if (Array.isArray(oracles)) {
      base.sourceCount = oracles.length;
      base.resolutionSeconds = oracles[0]?.resolution ?? null;
      // The Blend aggregator reads one source per asset (oracle_index) and takes NO median across
      // sources even when several are registered [P: price_data.rs returns a single source's price].
      base.crossSourceMedian = false;
      if (oracles.length < 2) notes.push("single upstream source: no cross-source median possible");
      else notes.push("aggregator registers multiple sources but prices each asset from one (oracle_index); no median");
    }
    const configs = (await r.tryCall(oracle, "asset_configs")) as
      | Record<string, { asset?: unknown; max_dev?: number; oracle_index?: number }>
      | undefined;
    if (configs && typeof configs === "object") {
      for (const c of Object.values(configs)) {
        const a = assetAddr(c.asset);
        if (a) base.perAsset[a] = { maxDevPct: c.max_dev ?? null, oracleIndex: c.oracle_index ?? null };
      }
    }
    return base;
  }

  if (isReflector) {
    base.kind = "reflector-sep40";
    base.baseAsset = assetAddr(await r.tryCall(oracle, "base"));
    base.decimals = num(await r.tryCall(oracle, "decimals"));
    base.resolutionSeconds = num(await r.tryCall(oracle, "resolution"));
    base.sourceCount = 1;
    notes.push("Reflector read directly (no aggregator wrapper); its node-cluster aggregation is off-chain and not visible here, so cross-source median is unknown");
    return base;
  }

  if (fns.has("lastprice") && fns.has("decimals")) {
    base.kind = "sep40-other";
    base.baseAsset = assetAddr(await r.tryCall(oracle, "base"));
    base.decimals = num(await r.tryCall(oracle, "decimals"));
    notes.push("SEP-40-shaped oracle of an unrecognised build; window/source semantics not determined");
    return base;
  }

  notes.push("oracle contract exposes neither the aggregator nor a SEP-40 interface this tool understands");
  return base;
}

/** The deviation bound (max_dev) is "armed" only when 0 < max_dev < 100 [P: oracle-aggregator type docs]. */
export function deviationArmed(maxDevPct: number | null): boolean {
  return maxDevPct !== null && maxDevPct > 0 && maxDevPct < 100;
}

function num(v: unknown): number | null {
  if (typeof v === "number") return v;
  if (typeof v === "bigint") return Number(v);
  return null;
}

/**
 * A SEP-40 Asset is `Stellar(address)` or `Other(symbol)`. Only the first has a Stellar contract
 * (and thus an SDEX book); `Other("USD")` is a synthetic unit and resolves to null here.
 */
function assetAddr(v: unknown): string | null {
  if (Array.isArray(v)) {
    const [tag, val] = v;
    if (tag === "Stellar" && typeof val === "string" && val.startsWith("C")) return val;
    return null;
  }
  return typeof v === "string" && v.startsWith("C") ? v : null;
}
