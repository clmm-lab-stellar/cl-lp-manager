// SPDX-License-Identifier: Apache-2.0
// Read-only HTTP layer with record/replay. Every network answer the scanner uses passes through
// here, so a run in `record` mode leaves a complete fixture set and a run in `replay` mode needs
// no network at all. Only GET and JSON-RPC POSTs of read methods are allowed (READ_ONLY_RPC, guard in @sik/net).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import { READ_ONLY_RPC, assertReadOnlyRequest, assertReadOnlyRpcMethod, sleep } from "@sik/net";

// On slow links Node's default 250 ms per-address attempt makes fetch fail with ETIMEDOUT where curl
// succeeds (seen on this machine 2026-11-03). A longer attempt window fixes it.
setDefaultAutoSelectFamilyAttemptTimeout(5000);

export type Mode = "live" | "record" | "replay";

// The read-only allowlist and guard live in @sik/net (LLR-006), shared with dex-volume and cl-backtest.
// READ_ONLY_RPC is re-exported so existing imports keep working.
export { READ_ONLY_RPC, sleep };

export interface FetcherOptions {
  mode: Mode;
  /** Directory holding one JSON file per recorded response. Required for record and replay. */
  fixtureDir?: string;
  /** Minimum gap between live requests to one host, ms. Session rule 7: at most 2 req/s. */
  minGapMs?: number;
  timeoutMs?: number;
  retries?: number;
}

export interface Recorded {
  key: string;
  url: string;
  body?: unknown;
  capturedAt: string;
  status: number;
  response: unknown;
}

export class FixtureMissing extends Error {
  constructor(key: string, url: string) {
    super(`fixture missing for ${url} (key ${key}); re-run with --mode record`);
  }
}

export function requestKey(url: string, body?: unknown): string {
  return createHash("sha256")
    .update(url)
    .update("\n")
    .update(body === undefined ? "" : JSON.stringify(body))
    .digest("hex")
    .slice(0, 32);
}

export class Fetcher {
  readonly mode: Mode;
  readonly fixtureDir: string | undefined;
  private readonly minGapMs: number;
  private readonly timeoutMs: number;
  private readonly retries: number;
  private readonly lastHit = new Map<string, number>();
  liveRequests = 0;
  replayHits = 0;
  memoHits = 0;
  /**
   * Answers already seen in this run, by request key. A full-fleet scan asks for the same order book,
   * SAC name() and oracle price many times; one read per key keeps the run polite to public endpoints
   * and makes every pool in one report see the same snapshot of a shared market.
   */
  private readonly memo = new Map<string, unknown>();

  constructor(opts: FetcherOptions) {
    this.mode = opts.mode;
    this.fixtureDir = opts.fixtureDir;
    this.minGapMs = opts.minGapMs ?? 500;
    this.timeoutMs = opts.timeoutMs ?? 25_000;
    this.retries = opts.retries ?? 2;
    if (this.mode !== "live" && !this.fixtureDir) throw new Error(`mode ${this.mode} needs a fixtureDir`);
    if (this.mode === "record" && this.fixtureDir) mkdirSync(this.fixtureDir, { recursive: true });
  }

  /** GET a JSON document. */
  async getJson(url: string): Promise<unknown> {
    return this.request(url, undefined);
  }

  /** POST a JSON-RPC request. The method must be in READ_ONLY_RPC. */
  async postJsonRpc(urls: readonly string[], method: string, params: unknown): Promise<unknown> {
    assertReadOnlyRpcMethod(method);
    const body = { jsonrpc: "2.0", id: 1, method, params };
    // The cache key ignores which endpoint answered, so replay works whichever one was used.
    const key = requestKey("rpc:" + method, params);
    if (this.memo.has(key)) {
      this.memoHits++;
      return this.memo.get(key);
    }
    const cached = this.readFixture(key, "rpc:" + method);
    if (cached !== undefined) {
      this.memo.set(key, cached);
      return cached;
    }
    let lastErr: unknown;
    for (const url of urls) {
      try {
        const res = await this.live(url, body);
        const r = res as { error?: unknown; result?: unknown };
        if (r.error !== undefined) throw new Error(`rpc error from ${url}: ${JSON.stringify(r.error).slice(0, 200)}`);
        this.writeFixture(key, "rpc:" + method, params, 200, r.result);
        this.memo.set(key, r.result);
        return r.result;
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
  }

  private async request(url: string, body: unknown): Promise<unknown> {
    const key = requestKey(url, body);
    if (this.memo.has(key)) {
      this.memoHits++;
      return this.memo.get(key);
    }
    const cached = this.readFixture(key, url);
    if (cached !== undefined) {
      this.memo.set(key, cached);
      return cached;
    }
    const res = await this.live(url, body);
    this.writeFixture(key, url, body, 200, res);
    this.memo.set(key, res);
    return res;
  }

  private readFixture(key: string, url: string): unknown {
    if (this.mode !== "replay" || !this.fixtureDir) return undefined;
    const p = join(this.fixtureDir, `${key}.json`);
    if (!existsSync(p)) throw new FixtureMissing(key, url);
    this.replayHits++;
    return (JSON.parse(readFileSync(p, "utf8")) as Recorded).response;
  }

  private writeFixture(key: string, url: string, body: unknown, status: number, response: unknown): void {
    if (this.mode !== "record" || !this.fixtureDir) return;
    const rec: Recorded = { key, url, body, capturedAt: new Date().toISOString(), status, response };
    writeFileSync(join(this.fixtureDir, `${key}.json`), JSON.stringify(rec));
  }

  private async live(url: string, body: unknown): Promise<unknown> {
    // Before any I/O, in every mode: GET, or a JSON-RPC POST of a read-only method (@sik/net).
    assertReadOnlyRequest(body === undefined ? "GET" : "POST", url, body);
    if (this.mode === "replay") throw new FixtureMissing(requestKey(url, body), url);
    const host = new URL(url).host;
    let attempt = 0;
    for (;;) {
      const wait = (this.lastHit.get(host) ?? 0) + this.minGapMs - Date.now();
      if (wait > 0) await sleep(wait);
      this.lastHit.set(host, Date.now());
      this.liveRequests++;
      try {
        const res = await fetch(url, {
          method: body === undefined ? "GET" : "POST",
          headers: body === undefined ? { accept: "application/json" } : { "content-type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(this.timeoutMs),
        });
        if (res.status === 404) return { __status: 404 };
        if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status} from ${url}`);
        if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
        return await res.json();
      } catch (e) {
        if (attempt++ >= this.retries) throw e;
        await sleep(1500 * attempt);
      }
    }
  }
}
