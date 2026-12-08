// SPDX-License-Identifier: Apache-2.0
// Project lint (typecheck is the main gate). Checks:
//  1. SPDX Apache-2.0 header in every .ts file under src/, test/, scripts/ (drafts/ are upstream-shaped and exempt).
//  2. Every ticket id "DLA-NNN" referenced in code exists in TASKS.md.
//  3. No bare open-work marker (words built below) without a DLA ticket id.
//  4. Every fixture set has provenance.json next to it.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = join(import.meta.dirname, "..");
const MARKER = new RegExp(`\\b(${["TO", "DO"].join("")}|${["FIX", "ME"].join("")})\\b`);
const problems: string[] = [];

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".ts")) out.push(p);
  }
  return out;
}

const tasks = readFileSync(join(root, "TASKS.md"), "utf8");
const tickets = new Set([...tasks.matchAll(/\|\s*(DLA-\d{3})\s*\|/g)].map((m) => m[1]));

for (const file of [...walk(join(root, "src")), ...walk(join(root, "test")), ...walk(join(root, "scripts"))]) {
  const rel = relative(root, file);
  const text = readFileSync(file, "utf8");
  if (!text.startsWith("// SPDX-License-Identifier: Apache-2.0")) problems.push(`${rel}: missing SPDX header`);
  for (const m of text.matchAll(/DLA-\d{3}/g)) if (!tickets.has(m[0])) problems.push(`${rel}: references ${m[0]} which is not in TASKS.md`);
  text.split("\n").forEach((line, i) => {
    if (MARKER.test(line) && !/DLA-\d{3}/.test(line)) problems.push(`${rel}:${i + 1}: open-work marker without ticket id`);
  });
}

const fix = join(root, "fixtures");
if (existsSync(fix)) {
  for (const set of readdirSync(fix)) {
    if (!statSync(join(fix, set)).isDirectory()) continue;
    if (!existsSync(join(fix, set, "provenance.json"))) problems.push(`fixtures/${set}: missing provenance.json`);
  }
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`lint ok (${tickets.size} tickets known)`);
