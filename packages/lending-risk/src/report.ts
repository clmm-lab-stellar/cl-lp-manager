// SPDX-License-Identifier: Apache-2.0
// Render a Report to Markdown. Pure: no network, no clock beyond what the Report already carries.
import type { Report } from "./types.ts";

const FLAG_LABEL: Record<string, string> = {
  NO_CROSS_SOURCE_MEDIAN: "no cross-source median",
  DEVIATION_UNBOUNDED: "deviation check off (max_dev)",
  SINGLE_SOURCE: "single upstream source",
  THIN_ASK_DEPTH: "thin ask depth (SDEX + modelled AMMs)",
  CHEAP_TO_MOVE: "cheap to move price",
  STALE_WINDOW_WIDE: "wide staleness window",
  ORACLE_NOT_LEGIBLE: "oracle config not readable",
  UNPRICEABLE: "no usable price/book",
};

function short(id: string): string {
  return id.length > 12 ? `${id.slice(0, 6)}…${id.slice(-4)}` : id;
}

function usd(n: number | null): string {
  if (n === null) return "n/a";
  if (n >= 1000) return `$${Math.round(n).toLocaleString("en-US")}`;
  return `$${n.toFixed(2)}`;
}

export function renderMarkdown(rep: Report): string {
  const L: string[] = [];
  L.push("# Lending Risk Lab: oracle-manipulability scan");
  L.push("");
  L.push(`Generated ${rep.generatedAt} · network ${rep.network} · mode \`${rep.mode}\` · as-of ledger ${rep.asOfLedger ?? "n/a"}`);
  L.push("");
  L.push(
    "Read-only. No transaction was signed or submitted. Every cost figure is an estimate of pushing every modelled venue +50%, not a floor on manipulating the oracle (the feed's weighting may make one venue cheaper to move): it sums the SDEX order book, classic AMM pools and Aquarius constant-product pools for the direct pair, and excludes unmodelled pools (Aquarius stable/concentrated, Sushi V3, Soroswap), multi-hop routes and the feed's averaging window; see per-reserve notes.",
  );
  L.push("");
  L.push(
    `Parameters: price-move probe +${(rep.params.movePct * 100).toFixed(0)}% · thin-ask threshold ${usd(rep.params.thinAskDepthUsd)} · cheap-to-move threshold ${usd(rep.params.cheapToMoveMaxUsd)} · wide-staleness ${rep.params.wideStaleSeconds}s.`,
  );
  L.push("");

  const totalFlagged = rep.pools.reduce((s, p) => s + p.flaggedReserves, 0);
  L.push("## Summary");
  L.push("");
  L.push(`- Pools scanned: **${rep.poolCount}**`);
  L.push(`- Reserves flagged manipulable: **${totalFlagged}**`);
  L.push(`- Pools with ≥1 flagged reserve: **${rep.pools.filter((p) => p.flaggedReserves > 0).length}**`);
  L.push("");

  L.push("| Pool | Ver | Status | Borrowing | Oracle | Sources | Median | Reserves | Flagged | Worst ratio |");
  L.push("|---|---|---|---|---|---|---|---|---|---|");
  for (const p of rep.pools) {
    const o = p.oracleResolution;
    L.push(
      `| ${p.name ?? short(p.pool)} | ${p.version} | ${p.statusName} | ${p.borrowingEnabled ? "open" : "paused (latent exposure)"} | ${o.kind} | ${o.sourceCount ?? "?"} | ${medianText(o.crossSourceMedian)} | ${p.reserves.length} | ${p.flaggedReserves} | ${p.worstRatio ? `${Math.round(p.worstRatio).toLocaleString("en-US")}×` : "n/a"} |`,
    );
  }
  L.push("");

  for (const p of rep.pools) {
    L.push(`## ${p.name ?? short(p.pool)} \`${p.pool}\``);
    L.push("");
    const o = p.oracleResolution;
    L.push(
      `Oracle \`${short(o.oracle)}\` (${o.kind}); base ${o.baseAsset ? short(o.baseAsset) : "?"}; decimals ${o.decimals ?? "?"}; max_age ${o.maxAgeSeconds ?? "?"}s; feed resolution ${o.resolutionSeconds ?? "?"}s; sources ${o.sourceCount ?? "?"}; cross-source median: **${medianText(o.crossSourceMedian)}**.`,
    );
    for (const n of o.notes) L.push(`  - ${n}`);
    L.push("");
    L.push("| Reserve | c_factor | Supplied | Borrowed | Price | Cost-to-move | of which SDEX | Borrowable against | Ratio | Manipulable | Flags |");
    L.push("|---|---|---|---|---|---|---|---|---|---|---|");
    for (const res of p.reserves) {
      L.push(
        `| ${res.symbol ? `${res.symbol} ` : ""}\`${short(res.asset)}\` | ${res.cFactor.toFixed(2)} | ${usd(res.suppliedUsd)} | ${usd(res.borrowedUsd)} | ${res.priceUsd === null ? "n/a" : `$${res.priceUsd.toPrecision(4)}`} | ${usd(res.costToManipulateUsd)} | ${usd(res.depth?.sdexCostToMoveUp ?? null)} | ${usd(res.borrowableAgainstUsd)} | ${res.manipulabilityRatio ? `${Math.round(res.manipulabilityRatio).toLocaleString("en-US")}×` : "n/a"} | ${res.manipulable ? "**YES**" : "no"} | ${res.flags.map((f) => FLAG_LABEL[f] ?? f).join(", ") || "n/a"} |`,
      );
    }
    L.push("");
    const notable = p.reserves.filter((res) => res.estimates.length);
    if (notable.length) {
      L.push("Estimates (every one labelled with its method):");
      for (const res of notable) for (const e of res.estimates) L.push(`  - ${res.symbol ?? ""} \`${short(res.asset)}\`: ${e}`);
      L.push("");
    }
  }

  if (rep.warnings.length) {
    L.push("## Warnings");
    L.push("");
    for (const w of rep.warnings) L.push(`- ${w}`);
    L.push("");
  }
  return L.join("\n");
}

function medianText(v: boolean | null): string {
  return v === null ? "unknown (oracle build not read, LRL-024)" : v ? "yes" : "no";
}
