// SPDX-License-Identifier: Apache-2.0
// Full-page screenshot of the built dashboard with a locally installed Chrome over the DevTools
// protocol (Node 22+ has a global WebSocket; no extra deps). Adapted from design/preview.
// Usage (from web/, after `pnpm build`):
//   node scripts/screenshot.mjs [out.png] [width] [hash route, e.g. #/backtest] [light|dark]
// Also prints document width, so horizontal overflow at phone width shows up.
// Env: CHROME=/path/to/chrome (default: google-chrome)
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const out = process.argv[2] ?? 'screenshot.png';
const width = Number(process.argv[3] ?? 1440);
const route = process.argv[4] ?? '#/';
const theme = process.argv[5] ?? 'light';
const chrome = process.env.CHROME ?? 'google-chrome';
const PREVIEW_PORT = Number(process.env.PREVIEW_PORT ?? 4307);
const CDP_PORT = Number(process.env.CDP_PORT ?? 9407);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
    } catch {
      /* not up yet */
    }
    await sleep(250);
  }
  throw new Error(`timed out waiting for ${url}`);
}

const server = spawn('npx', ['vite', 'preview', '--port', String(PREVIEW_PORT), '--strictPort'], { stdio: 'ignore' });
const profile = mkdtempSync(join(tmpdir(), 'sik-shot-'));
const browser = spawn(
  chrome,
  ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', `--user-data-dir=${profile}`, `--remote-debugging-port=${CDP_PORT}`, 'about:blank'],
  { stdio: 'ignore' },
);

try {
  await waitFor(`http://localhost:${PREVIEW_PORT}/`);
  await waitFor(`http://127.0.0.1:${CDP_PORT}/json/version`);
  const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = ++id;
      pending.set(n, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
      ws.send(JSON.stringify({ id: n, method, params }));
    });

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://localhost:${PREVIEW_PORT}/` });
  await sleep(1200);
  await send('Runtime.evaluate', { expression: `localStorage.setItem('sik-theme', '${theme}')` });
  await send('Page.navigate', { url: `http://localhost:${PREVIEW_PORT}/${route}` });
  await sleep(300);
  await send('Page.reload'); // a hash-only navigation keeps the document; reload re-runs the theme init
  await sleep(2500); // fonts + first render
  await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true });
  // captureBeyondViewport leaves tiles past the first few thousand pixels
  // unpainted in headless Chrome, so the viewport is grown to the full page
  // instead. min-h-[100dvh] shells would then stretch to that height, so they
  // are released first (screenshot only; the page itself is unchanged).
  await send('Runtime.evaluate', {
    expression: `(() => { const s = document.createElement('style'); s.textContent = '[class*="min-h-[100dvh]"]{min-height:0 !important}'; document.head.appendChild(s); })()`,
  });
  const { result } = await send('Runtime.evaluate', { expression: 'document.documentElement.scrollHeight', returnByValue: true });
  const height = Math.min(Number(result.value), 30000);
  const sw = await send('Runtime.evaluate', { expression: 'document.documentElement.scrollWidth', returnByValue: true });
  console.log(`document width ${sw.result.value} at viewport ${width}${Number(sw.result.value) > width ? ' (HORIZONTAL OVERFLOW)' : ''}`);
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await sleep(800);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log(`wrote ${out} (${width}x${height})`);
  ws.close();
} finally {
  browser.kill();
  server.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
