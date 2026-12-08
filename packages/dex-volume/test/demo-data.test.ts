// SPDX-License-Identifier: Apache-2.0
// DLA-021: the dashboard data file is derived only from committed files, is deterministic, and every figure
// it carries can be traced to a fixture with provenance.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { demoDataJson, OUT, ROOT } from "../scripts/demo-data.ts";

interface Win {
  id: string;
  capturedAt: string;
  provenanceFile: string;
  results: Array<{ slug: string; usd: number; fromLedger: number | null; toLedger: number | null; counted: number | null; events: number | null }>;
}

test("demo data is deterministic (same inputs, same bytes)", () => {
  assert.equal(demoDataJson(), demoDataJson());
});

test("every window and figure points at a committed provenance file and a ledger range", () => {
  const d = JSON.parse(demoDataJson()) as { windows: Win[]; sourceFiles: string[]; crosscheck: { provenanceFile: string } };
  assert.ok(d.windows.length >= 3);
  for (const w of d.windows) {
    assert.ok(existsSync(join(ROOT, w.provenanceFile)), w.provenanceFile);
    assert.match(w.capturedAt, /^\d{4}-\d{2}-\d{2}T/);
    for (const r of w.results) {
      assert.ok(Number.isFinite(r.usd) && r.usd >= 0, `${w.id}/${r.slug} usd`);
      assert.ok(r.fromLedger !== null && r.toLedger !== null && r.toLedger > r.fromLedger, `${w.id}/${r.slug} ledgers`);
      assert.ok(r.counted !== null && r.events !== null && r.counted <= r.events, `${w.id}/${r.slug} counts`);
    }
  }
  for (const f of d.sourceFiles) assert.ok(existsSync(join(ROOT, f)), f);
  assert.ok(existsSync(join(ROOT, d.crosscheck.provenanceFile)));
});

test("the committed web/src/data/demo.json is up to date (run `pnpm demo:data`)", () => {
  assert.equal(readFileSync(OUT, "utf8"), demoDataJson());
});
