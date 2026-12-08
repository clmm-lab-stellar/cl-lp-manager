// SPDX-License-Identifier: Apache-2.0
// Replays every captured fixture set offline and checks the adapters reproduce the captured output exactly.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { makeContext, PROJECT_ROOT, runWithUsd } from "../src/cli.ts";

const FIX = join(PROJECT_ROOT, "fixtures");
const sets = existsSync(FIX) ? readdirSync(FIX).filter((d) => existsSync(join(FIX, d, "expected.json"))) : [];

test("at least one captured fixture set exists", () => {
  assert.ok(sets.length > 0, "run `node src/cli.ts capture ...` (see TESTING.md)");
});

for (const set of sets) {
  const expected = JSON.parse(readFileSync(join(FIX, set, "expected.json"), "utf8")) as Record<string, { window: { startTimestamp: number; endTimestamp: number } }>;
  const provenance = JSON.parse(readFileSync(join(FIX, set, "provenance.json"), "utf8")) as { capturedAt: string; endpoints: unknown };
  for (const [slug, exp] of Object.entries(expected)) {
    test(`fixture ${set}: ${slug} reproduces offline`, async () => {
      assert.ok(provenance.capturedAt && provenance.endpoints, "provenance.json incomplete");
      const ctx = makeContext(join(FIX, set, "http"), "offline");
      const got = await runWithUsd(slug, exp.window.startTimestamp, exp.window.endTimestamp, ctx);
      assert.deepEqual(JSON.parse(JSON.stringify(got)), exp);
      assert.equal(ctx.http.liveRequests, 0);
    });
  }
}
