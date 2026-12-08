// SPDX-License-Identifier: Apache-2.0
// Polite, cache-first HTTP client. Every response is stored on disk with its request and fetch time, so
// adapters can be re-run offline on the same bytes (fixtures). Live mode is read-only GET/POST (JSON-RPC
// reads); requests are serialised and spaced at least `minIntervalMs` apart (default 550 ms, under 2 req/s).
// Every live request passes the @sik/net read-only guard first (LLR-006).
import { createHash } from "node:crypto";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "node:net";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { assertReadOnlyRequest, sleep } from "@sik/net";

export { sleep };

// Slow links here: Node's default 250 ms per-address connect attempt (Happy Eyeballs) fails before IPv4 answers.
setDefaultAutoSelectFamilyAttemptTimeout(10_000);

export type HttpMode = "live" | "offline";

export interface CachedResponse {
  request: { method: "GET" | "POST"; url: string; body?: unknown };
  fetchedAt: string;
  status: number;
  body: unknown;
}

export class CacheMiss extends Error {
  readonly url: string;
  constructor(url: string) {
    super(`offline cache miss for ${url}`);
    this.url = url;
  }
}

export class HttpError extends Error {
  readonly url: string;
  readonly status: number;
  readonly bodyText: string;
  constructor(url: string, status: number, bodyText: string) {
    super(`HTTP ${status} for ${url}: ${bodyText.slice(0, 200)}`);
    this.url = url;
    this.status = status;
    this.bodyText = bodyText;
  }
}

export interface HttpClientOptions {
  cacheDir: string;
  mode: HttpMode;
  minIntervalMs?: number;
  userAgent?: string;
  /** Retries for 429/5xx/network errors in live mode, with backoff. */
  retries?: number;
  /** Called after each live fetch (for capture logs). */
  onLiveFetch?: (r: CachedResponse) => void;
}

export function cacheKey(method: string, url: string, body?: unknown): string {
  return createHash("sha256")
    .update(`${method} ${url}\n${body === undefined ? "" : JSON.stringify(body)}`)
    .digest("hex");
}

export class HttpClient {
  readonly cacheDir: string;
  readonly mode: HttpMode;
  private readonly minIntervalMs: number;
  private readonly userAgent: string;
  private readonly retries: number;
  private readonly onLiveFetch: ((r: CachedResponse) => void) | undefined;
  private queue: Promise<void> = Promise.resolve();
  private lastAt = 0;
  private noStore = false;
  liveRequests = 0;
  cacheHits = 0;

  constructor(o: HttpClientOptions) {
    this.cacheDir = o.cacheDir;
    this.mode = o.mode;
    this.minIntervalMs = o.minIntervalMs ?? 550;
    this.userAgent = o.userAgent ?? "sik-defillama-adapters/0.1 (read-only research harness)";
    this.retries = o.retries ?? 6;
    this.onLiveFetch = o.onLiveFetch;
  }

  /** Same client settings, but never reads or writes the cache (for "latest state" probes such as getHealth). */
  uncached(): HttpClient {
    const c = new HttpClient({ cacheDir: this.cacheDir, mode: "live", minIntervalMs: this.minIntervalMs, userAgent: this.userAgent, retries: this.retries });
    c.noStore = true;
    return c;
  }

  path(key: string): string {
    return join(this.cacheDir, key.slice(0, 2), `${key}.json.gz`);
  }

  readCache(method: "GET" | "POST", url: string, body?: unknown): CachedResponse | undefined {
    const p = this.path(cacheKey(method, url, body));
    if (!existsSync(p)) return undefined;
    return JSON.parse(gunzipSync(readFileSync(p)).toString("utf8")) as CachedResponse;
  }

  /** Write a response into the cache (tests and hand-made fixtures). */
  store(method: "GET" | "POST", url: string, body: unknown, responseBody: unknown, fetchedAt = "1970-01-01T00:00:00.000Z"): void {
    const p = this.path(cacheKey(method, url, body));
    mkdirSync(dirname(p), { recursive: true });
    const request: CachedResponse["request"] = body === undefined ? { method, url } : { method, url, body };
    writeFileSync(p, gzipSync(JSON.stringify({ request, fetchedAt, status: 200, body: responseBody } satisfies CachedResponse)));
  }

  async getJson<T>(url: string): Promise<T> {
    return (await this.request("GET", url)) as T;
  }

  async postJson<T>(url: string, body: unknown): Promise<T> {
    return (await this.request("POST", url, body)) as T;
  }

  private async request(method: "GET" | "POST", url: string, body?: unknown): Promise<unknown> {
    if (this.noStore) return (await this.liveFetch(method, url, body)).body;
    const cached = this.readCache(method, url, body);
    if (cached) {
      this.cacheHits++;
      return cached.body;
    }
    if (this.mode === "offline") throw new CacheMiss(url);
    const res = await this.liveFetch(method, url, body);
    const p = this.path(cacheKey(method, url, body));
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, gzipSync(JSON.stringify(res)));
    this.onLiveFetch?.(res);
    return res.body;
  }

  private async throttle(): Promise<void> {
    const prev = this.queue;
    let release!: () => void;
    this.queue = new Promise<void>((r) => (release = r));
    await prev;
    const wait = this.lastAt + this.minIntervalMs - Date.now();
    if (wait > 0) await sleep(wait);
    this.lastAt = Date.now();
    release();
  }

  private async liveFetch(method: "GET" | "POST", url: string, body?: unknown): Promise<CachedResponse> {
    // Before any I/O: GET, or a JSON-RPC POST (single or batch) of read-only methods only (@sik/net).
    assertReadOnlyRequest(method, url, body);
    let attempt = 0;
    for (;;) {
      await this.throttle();
      this.liveRequests++;
      try {
        const init: RequestInit = {
          method,
          headers: { "user-agent": this.userAgent, accept: "application/json", ...(body === undefined ? {} : { "content-type": "application/json" }) },
          signal: AbortSignal.timeout(60_000),
        };
        if (body !== undefined) init.body = JSON.stringify(body);
        const r = await fetch(url, init);
        const text = await r.text();
        if (r.status === 429 || r.status >= 500) throw new HttpError(url, r.status, text);
        if (!r.ok) throw new HttpError(url, r.status, text); // 4xx other than 429: not retried below
        const req: CachedResponse["request"] = body === undefined ? { method, url } : { method, url, body };
        return { request: req, fetchedAt: new Date().toISOString(), status: r.status, body: JSON.parse(text) };
      } catch (e) {
        const retriable = !(e instanceof HttpError) || e.status === 429 || e.status >= 500;
        if (!retriable || attempt >= this.retries) throw e;
        attempt++;
        await sleep(1000 * 2 ** attempt);
      }
    }
  }
}
