// SPDX-License-Identifier: Apache-2.0
// Package lint (typecheck is the main gate). Checks:
//  1. SPDX Apache-2.0 header in every .ts file under src/, test/, scripts/.
//  2. No bare open-work marker (words built below) without a ticket id (LLR-NNN or another XXX-NNN).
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

const files = [...walk(join(root, "src")), ...walk(join(root, "test")), ...walk(join(root, "scripts"))];
for (const file of files) {
  const rel = relative(root, file);
  const text = readFileSync(file, "utf8");
  if (!text.startsWith("// SPDX-License-Identifier: Apache-2.0")) problems.push(`${rel}: missing SPDX header`);
  text.split("\n").forEach((line, i) => {
    if (MARKER.test(line) && !/\b[A-Z]{3}-\d{3}\b/.test(line)) problems.push(`${rel}:${i + 1}: open-work marker without ticket id`);
  });
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`lint ok (${files.length} files)`);
