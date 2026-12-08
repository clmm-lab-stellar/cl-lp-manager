// SPDX-License-Identifier: Apache-2.0
// Typed access to web/src/data/demo.json, which `pnpm demo:data` builds from committed captures only.
// The report types are the scanner's own (../../../src/types.ts), so the UI cannot drift from the schema.
import raw from '../data/demo.json';
import type { Flag, PoolAssessment, Report, ReserveAssessment } from '../../../src/types.ts';
import type { ClassifyResult } from '../../../src/model.ts';
import type { Provenance } from '../ui/kit';

export type { Flag, PoolAssessment, ReserveAssessment };

export interface Demo {
  schema: string;
  builtBy: string;
  capture: {
    kind: 'recorded';
    startedAt: string;
    finishedAt: string;
    ledger: number | null;
    discovery: string;
    capturedBy: string;
    sources: string[];
    failedPools: { pool: string; reason: string }[];
    fixtureDir: string;
  };
  discovered: { pool: string; factory: string; factoryLabel: string; backstop: string | null; via: 'reward-zone' | 'published' }[];
  report: Report;
  backtest: {
    pool: string;
    incidentDate: string;
    incidentLedgers: number[];
    kind: string;
    sources: string[];
    sourceNotes: Record<string, string>;
    estimatedFields: Record<string, string>;
    expectedNote: string;
    oracle: Report['pools'][number]['oracleResolution'];
    reserve: { asset: string; cFactor: number; lFactor: number; suppliedUnits: number; enabled: boolean };
    book: { referencePrice: number; askDepthBoundAsset: number; comment: string };
    poolBorrowableOtherUsd: number;
    movePct: number;
    costToMove: { costUpperBoundUsd: number; askDepthBoundAsset: number; targetPrice: number; ratioLowerBound: number };
    incident: ClassifyResult;
    counterfactual: { oracle: { sourceCount: number; crossSourceMedian: boolean | null; maxDevPct: number }; result: ClassifyResult };
  };
  ammValidation: {
    pool: string;
    tokens: string[];
    reservesStroops: [string, string];
    feeBps: number;
    spotPrice: number;
    targetPrice: number;
    predictedInStroops: string;
    predictedOutStroops: number;
    contractOutStroops: string;
    diffStroops: number;
    ledger: number;
  } | null;
}

export const demo = raw as unknown as Demo;
export const report = demo.report;

/** Provenance of everything read from the recorded mainnet fleet capture. */
export const CAPTURE: Provenance = {
  kind: 'recorded',
  ledger: demo.capture.ledger ?? undefined,
  date: demo.capture.finishedAt.slice(0, 10),
  source: 'fixtures/mainnet',
  note: `Read-only capture by ${demo.capture.capturedBy}. Replayed offline by pnpm demo:data.`,
};

/** Provenance for a cost-to-move figure: computed from the capture [E]. */
export const COST_ESTIMATE: Provenance = {
  kind: 'estimate',
  ledger: demo.capture.ledger ?? undefined,
  date: demo.capture.finishedAt.slice(0, 10),
  source: 'SDEX + classic AMM + Aquarius CP',
  note: 'Sum of the quote spent to move each modelled venue to +50%; unmodelled AMM pools and multi-hop routes are not counted. It bounds moving every modelled venue, not manipulating the oracle: the feed weights venues in ways not modelled, so a single-venue push may be cheaper (RISKS #1).',
};

/** Reconstruction from cited reports. No ledger is pinned: no ledger holds the pre-attack book. */
export const BACKTEST: Provenance = {
  kind: 'estimate',
  date: demo.backtest.incidentDate,
  source: 'reconstructed from cited reports',
  note: 'Not a live capture and not pinned to a ledger. Cited: Rekt (<5 USTRY of asks), DK27ss PoC and Keel (config, ~$10.86M borrowed). Estimates [E]: USTRY c_factor, the 5 USTRY depth bound, the borrowed-value proxy.',
};

/** Why a flag is shown as assumed rather than read: the oracle build was not read (LRL-024). */
export function flagAssumed(flag: Flag, oracle: { crossSourceMedian: boolean | null }): boolean {
  return flag === 'NO_CROSS_SOURCE_MEDIAN' && oracle.crossSourceMedian === null;
}

export const FLAG_TEXT: Record<Flag, { label: string; why: string }> = {
  NO_CROSS_SOURCE_MEDIAN: {
    label: 'No cross-source median',
    why: 'The oracle prices this asset from one source, so one manipulated feed moves the pool price.',
  },
  SINGLE_SOURCE: { label: 'Single upstream source', why: 'Only one upstream oracle is registered on the aggregator.' },
  DEVIATION_UNBOUNDED: {
    label: 'Deviation check off',
    why: 'The aggregator max_dev for this asset is unset or 0 or at least 100, so no price-jump bound applies.',
  },
  THIN_ASK_DEPTH: {
    label: 'Thin ask depth',
    why: 'Less than the threshold in USD sits between spot and +50% across the SDEX and modelled AMM pools.',
  },
  CHEAP_TO_MOVE: { label: 'Cheap to move', why: 'Pushing the price +50% costs less than the cheap-to-move threshold.' },
  STALE_WINDOW_WIDE: { label: 'Wide staleness window', why: 'max_age is longer than the wide-staleness threshold.' },
  ORACLE_NOT_LEGIBLE: { label: 'Oracle not legible', why: 'The oracle contract is not an interface this tool can read.' },
  UNPRICEABLE: { label: 'No usable price or book', why: 'No oracle price or no market to measure.' },
};

const USD0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const USD2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const USDC = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });

/** Full dollars at or above $1,000, cents below. */
export function usd(n: number): string {
  return Math.abs(n) >= 1000 ? USD0.format(n) : USD2.format(n);
}
/** Compact for chart labels and tiles ($12.4M); exact value goes in the tooltip. */
export function usdCompact(n: number): string {
  return Math.abs(n) < 10_000 ? usd(n) : USDC.format(n);
}
export function price(n: number): string {
  return n >= 1 ? n.toFixed(4) : n.toPrecision(4);
}
export function ratio(n: number): string {
  if (n > 0 && n < 0.01) return '<0.01x';
  return `${n >= 100 ? Math.round(n).toLocaleString('en-US') : n.toFixed(n >= 10 ? 0 : 2)}x`;
}

/** Pool name, with "(v1)" on v1 pools: Blend reuses names across versions (two pools are called YieldBlox). */
export function poolLabel(p: { name: string | null; pool: string; version: string }): string {
  const base = p.name ?? `${p.pool.slice(0, 6)}…${p.pool.slice(-4)}`;
  return p.version === 'v1' ? `${base} (v1)` : base;
}
export function reserveLabel(r: { symbol: string | null; asset: string }): string {
  return r.symbol ?? `${r.asset.slice(0, 6)}…${r.asset.slice(-4)}`;
}

/** How a pool was found, from the discovery record. */
export function foundVia(pool: string): string {
  const d = demo.discovered.find((x) => x.pool === pool);
  if (!d) return 'unknown';
  return d.via === 'reward-zone' ? `Backstop reward zone (${d.factoryLabel})` : 'Blend-published list';
}

export const STATUS_TEXT: Record<string, string> = {
  admin_active: 'Active (admin)',
  active: 'Active',
  admin_on_ice: 'On ice (admin)',
  on_ice: 'On ice',
  admin_frozen: 'Frozen (admin)',
  frozen: 'Frozen',
  setup: 'Setup',
};
