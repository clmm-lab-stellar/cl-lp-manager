// SPDX-License-Identifier: Apache-2.0
// The committed sample report must carry every key the JSON Schema marks required, at every level,
// and only enum values the schema allows. (A small structural check; no schema-validator dependency.)
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "..");
const schema = JSON.parse(readFileSync(join(root, "schemas/report.schema.json"), "utf8"));
const reportPath = join(root, "out/report.json");

type Node = { required?: string[]; properties?: Record<string, Node>; items?: Node; enum?: unknown[]; const?: unknown; type?: unknown };

function check(value: unknown, node: Node, path: string): void {
  if (node.const !== undefined) assert.equal(value, node.const, path);
  if (node.enum && value !== null) assert.ok(node.enum.includes(value), `${path}: ${String(value)} not in enum`);
  if (Array.isArray(value) && node.items) value.forEach((v, i) => check(v, node.items!, `${path}[${i}]`));
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const k of node.required ?? []) assert.ok(k in (value as object), `${path}: missing required ${k}`);
    for (const [k, sub] of Object.entries(node.properties ?? {}))
      if (k in (value as object)) check((value as Record<string, unknown>)[k], sub, `${path}.${k}`);
  }
}

test("out/report.json conforms to the schema's required keys and enums", { skip: !existsSync(reportPath) }, () => {
  check(JSON.parse(readFileSync(reportPath, "utf8")), schema as Node, "report");
});
