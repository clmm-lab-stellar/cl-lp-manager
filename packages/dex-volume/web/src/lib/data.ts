// SPDX-License-Identifier: Apache-2.0
// Typed view of src/data/demo.json (written by `pnpm demo:data` from committed fixtures; never edited by hand).
import raw from '../data/demo.json';
import type { Provenance } from '../ui/kit';

export type Symbol3 = 'USDC' | 'EURC' | 'XLM';

export interface VenueResult {
  slug: string;
  usd: number;
  unpricedTokens: number;
  byToken: Array<{ symbol: Symbol3; units: number; price: number; usd: number }>;
  fromLedger: number | null;
  toLedger: number | null;
  events: number | null;
  counted: number | null;
  noCoreAsset: number | null;
  issuerExcluded: number | null;
  issuerExcludedLeg: Record<string, number>;
  requests: number | null;
  requestKind: string;
  pools: number | null;
  poolSource: string | null;
  eventWord: 'trades' | 'swaps';
}

export interface MeasuredWindow {
  id: string;
  start: string;
  end: string;
  hours: number;
  capturedAt: string;
  script: string;
  endpoints: Record<string, string>;
  liveRequests: number;
  provenanceFile: string;
  prices: Partial<Record<Symbol3, number>>;
  results: VenueResult[];
}

export interface Comparison {
  what: string;
  ours: number;
  theirs: number;
  diffPct: number;
}

export interface Venue {
  slug: string;
  name: string;
  kind: string;
  version: number;
  start: string;
  sources: string[];
  methodology: string;
  doublecounted: boolean;
  status: 'works' | 'stub';
  draft: { kind: 'horizon' | 'dune'; files: string[]; pr: string } | null;
}

export interface DemoData {
  schema: number;
  generatedBy: string;
  sourceFiles: string[];
  windows: MeasuredWindow[];
  crosscheck: {
    pair: string;
    window: { startIso: string; endIso: string; fromLedger: number; toLedger: number };
    stellarExpertFetchedAt: string;
    ours: Record<string, { trades: number; pages: number }>;
    aggregations: { buckets: number; trades: number; base_volume: number; counter_volume: number };
    comparisons: Comparison[];
    capturedAt: string;
    script: string;
    liveRequests: number;
    provenanceFile: string;
  };
  poolRegistry: {
    capturedAt: string;
    coveredThroughLedger: number;
    coverageRule: string;
    factories: Array<{ factory: string; events: number; fetchedAt: string }>;
    provenanceFile: string;
  };
  issuerFinding: { window: string; trades: number; usdcUnits: number; xlmUnits: number; countedUsd: number; xlmPrice: number | null } | null;
  venues: Venue[];
  drafts: Array<{ path: string; title: string; lines: number; text: string }>;
  tickets: Array<{ id: string; title: string; status: string }>;
}

export const DATA = raw as unknown as DemoData;

export const VENUE_BY_SLUG: Record<string, Venue> = Object.fromEntries(DATA.venues.map((v) => [v.slug, v]));

export function venueName(slug: string): string {
  return VENUE_BY_SLUG[slug]?.name ?? slug;
}

const USD0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const USD2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const USDM = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 });
const INT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const UNITS = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** $3.29M above a million, whole dollars above $100, cents below. */
export function usd(n: number): string {
  if (Math.abs(n) >= 1_000_000) return USDM.format(n);
  return Math.abs(n) >= 100 ? USD0.format(n) : USD2.format(n);
}
export function usdExact(n: number): string {
  return USD2.format(n);
}
export function int(n: number): string {
  return INT.format(n);
}
export function amount(n: number): string {
  return UNITS.format(n);
}

function hhmm(iso: string): string {
  return iso.slice(11, 16);
}

/** "2026-11-02, 12:00-13:00 UTC" or "2026-11-07, full UTC day". */
export function windowLabel(w: Pick<MeasuredWindow, 'start' | 'end' | 'hours'>): string {
  if (w.hours === 24 && w.start.slice(11, 19) === '00:00:00') return `${w.start.slice(0, 10)}, full UTC day`;
  return `${w.start.slice(0, 10)}, ${hhmm(w.start)}-${hhmm(w.end)} UTC`;
}
export function windowLength(w: Pick<MeasuredWindow, 'hours'>): string {
  return w.hours === 1 ? '1 hour' : `${w.hours} hours`;
}

/** Provenance for a figure from one fixture window. The chip pins the last ledger of the window. */
export function windowProvenance(w: MeasuredWindow, r?: VenueResult): Provenance {
  const from = r?.fromLedger ?? Math.min(...w.results.map((x) => x.fromLedger ?? Infinity));
  const to = r?.toLedger ?? Math.max(...w.results.map((x) => x.toLedger ?? 0));
  return {
    kind: 'recorded',
    ledger: to - 1,
    date: w.capturedAt,
    source: w.provenanceFile,
    note: `Ledgers ${int(from)} to ${int(to - 1)}; window ${windowLabel(w)}; the date in the chip is the capture time; captured by "${w.script}"; ${w.provenanceFile}`,
  };
}

export const CROSSCHECK_PROVENANCE: Provenance = {
  kind: 'recorded',
  ledger: DATA.crosscheck.window.toLedger - 1,
  date: DATA.crosscheck.capturedAt,
  source: DATA.crosscheck.provenanceFile,
  note: `Ledgers ${int(DATA.crosscheck.window.fromLedger)} to ${int(DATA.crosscheck.window.toLedger - 1)}; 24 h ending ${DATA.crosscheck.window.endIso}; "${DATA.crosscheck.script}"`,
};

export const REPO_FILE_NOTE = 'Path relative to projects/defillama-adapters in the kit repository.';
