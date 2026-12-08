// SPDX-License-Identifier: Apache-2.0
// The upstream-shaped drafts for the Horizon-backed adapters are run offline on the captured fixtures through
// local shims, and must produce the same balances as this project's adapters. Dune-backed drafts cannot run
// here (no Dune access); for them this file checks only that they load and declare the expected shape.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { DRAFTS_DIR, registerDraftLoader } from "../scripts/draft-loader.ts";
import { PROJECT_ROOT } from "../src/cli.ts";
import { makeOptions } from "../src/harness/window.ts";
import { HttpClient } from "../src/net/http.ts";

registerDraftLoader();
const shim = (await import(join(DRAFTS_DIR, "utils", "fetchURL.ts"))) as { setShimHttp: (c: HttpClient) => void };
type Draft = { default: { version: number; pullHourly?: boolean; start: string; chains: string[]; dependencies?: string[]; methodology: Record<string, string>; fetch: (o: unknown) => Promise<{ dailyVolume: { getBalances(): Record<string, string> } }> } };
const load = async (slug: string): Promise<Draft["default"]> => ((await import(join(DRAFTS_DIR, "dexs", slug, "index.ts"))) as Draft).default;

const FIX = join(PROJECT_ROOT, "fixtures");
const sets = existsSync(FIX) ? readdirSync(FIX).filter((d) => existsSync(join(FIX, d, "expected.json"))) : [];

for (const slug of ["stellar-dex", "stellar-amm"]) {
  for (const set of sets) {
    const expected = JSON.parse(readFileSync(join(FIX, set, "expected.json"), "utf8")) as Record<string, { window: { startTimestamp: number; endTimestamp: number }; dailyVolume: Record<string, string> }>;
    const exp = expected[slug];
    if (!exp) continue;
    test(`draft dexs/${slug} matches the local adapter on fixture ${set}`, async () => {
      const draft = await load(slug);
      assert.equal(draft.version, 2);
      assert.equal(draft.pullHourly, true);
      shim.setShimHttp(new HttpClient({ cacheDir: join(FIX, set, "http"), mode: "offline" }));
      const res = await draft.fetch(makeOptions("stellar", exp.window.startTimestamp, exp.window.endTimestamp));
      assert.deepEqual(res.dailyVolume.getBalances(), exp.dailyVolume);
    });
  }
}

for (const slug of ["sushi-stellar", "phoenix-defi-hub"]) {
  test(`draft dexs/${slug} loads, is a Dune version 1 adapter, and refuses to run without Dune`, async () => {
    const draft = await load(slug);
    assert.equal(draft.version, 1);
    assert.deepEqual(draft.dependencies, ["dune"]);
    assert.ok(draft.methodology["Volume"]);
    await assert.rejects(draft.fetch(makeOptions("stellar", 1793577600, 1793664000)), /not available locally/);
  });
}
