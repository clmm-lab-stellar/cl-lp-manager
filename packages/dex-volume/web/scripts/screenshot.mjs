// SPDX-License-Identifier: Apache-2.0
// Full-page screenshots of the built dashboard (after `pnpm build`) with a local Chrome over the DevTools protocol.
// Adapted from design/preview/scripts/screenshot.mjs. No network beyond localhost; the live-sample view is shot in
// its idle state (it reads nothing until clicked).
//   node scripts/screenshot.mjs <outDir> [width] [theme light|dark] [routes, comma-separated, e.g. "/,/method"] [click button text]
// With a 5th argument the script clicks the first button with that text and waits 8 s (used once to exercise the
// live sample: two read-only GETs to horizon.stellar.org).
// Env: CHROME=/path/to/chrome (default: google-chrome)
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const outDir = process.argv[2] ?? 'shots';
const width = Number(process.argv[3] ?? 1440);
const theme = process.argv[4] ?? 'light';
const routes = (process.argv[5] ?? '/,/method,/live,/adapters').split(',');
const clickText = process.argv[6];
const chrome = process.env.CHROME ?? 'google-chrome';
const PREVIEW_PORT = 4181;
const CDP_PORT = 9341;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(url, tries = 80) {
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

mkdirSync(outDir, { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--port', String(PREVIEW_PORT), '--strictPort'], { stdio: 'ignore' });
const profile = mkdtempSync(join(tmpdir(), 'dla-shot-'));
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
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
  for (const route of routes) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 });
    await send('Page.navigate', { url: `http://localhost:${PREVIEW_PORT}/#${route}` });
    await sleep(2000);
    await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true });
    if (clickText) {
      await send('Runtime.evaluate', { expression: `[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(clickText)})?.click()` });
      await sleep(8000);
    }
    await send('Runtime.evaluate', {
      expression: `(() => { const s = document.createElement('style'); s.textContent = '[class*="min-h-[100dvh]"]{min-height:0 !important}'; document.head.appendChild(s); })()`,
    });
    const dims = await send('Runtime.evaluate', {
      expression: 'JSON.stringify([document.documentElement.scrollHeight, document.documentElement.scrollWidth])',
      returnByValue: true,
    });
    const [h, w] = JSON.parse(dims.result.value);
    if (w > width) {
      // Name the elements that stick out past the viewport and are not inside a scrolling container.
      const off = await send('Runtime.evaluate', {
        expression: `JSON.stringify([...document.querySelectorAll('body *')].filter((el) => {
          if (el.getBoundingClientRect().right <= innerWidth + 1) return false;
          for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return false; }
          return true;
        }).slice(0, 8).map((el) => el.tagName + '.' + String(el.className).slice(0, 90) + ' right=' + Math.round(el.getBoundingClientRect().right)))`,
        returnByValue: true,
      });
      console.log('  overflow:', off.result.value);
    }
    const height = Math.min(Number(h), 16000);
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
    await sleep(700);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const name = `${route === '/' ? 'overview' : route.slice(1)}${clickText ? '-clicked' : ''}-${theme}-${width}.png`;
    writeFileSync(join(outDir, name), Buffer.from(shot.data, 'base64'));
    console.log(`wrote ${name} (${width}x${height}); document width ${w}${w > width ? ' HORIZONTAL OVERFLOW' : ''}`);
  }
  ws.close();
} finally {
  browser.kill();
  server.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
