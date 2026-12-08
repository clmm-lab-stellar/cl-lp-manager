// SPDX-License-Identifier: Apache-2.0
// Module hooks so the upstream-shaped drafts (extensionless relative imports, bare JSON imports, as in
// DefiLlama dimension-adapters) load under Node's type stripping. Scoped to files under drafts/upstream/.
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { existsSync } from "node:fs";
import { join } from "node:path";

const DRAFTS = pathToFileURL(join(import.meta.dirname, "..", "drafts", "upstream")).href;

let registered = false;
export function registerDraftLoader(): void {
  if (registered) return;
  registered = true;
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (context.parentURL?.startsWith(DRAFTS) && specifier.startsWith(".") && !/\.(ts|json|js)$/.test(specifier)) {
        const base = fileURLToPath(new URL(specifier, context.parentURL));
        for (const cand of [`${base}.ts`, join(base, "index.ts")]) {
          if (existsSync(cand)) return { url: pathToFileURL(cand).href, shortCircuit: true };
        }
      }
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (url.startsWith(DRAFTS) && url.endsWith(".json")) {
        return { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")};`, shortCircuit: true };
      }
      return nextLoad(url, context);
    },
  });
}

export const DRAFTS_DIR = fileURLToPath(DRAFTS);
