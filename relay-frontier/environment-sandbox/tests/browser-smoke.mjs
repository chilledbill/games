// Browser smoke test: loads every arena in headless Chrome, checks for
// console errors, validates spawns and saves screenshots.
//   npx http-server <repo root> -p 8123 &
//   node relay-frontier/environment-sandbox/tests/browser-smoke.mjs [baseUrl] [outDir]
// Needs the `playwright` package (global install is fine).

import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require(require('node:child_process').execSync('npm root -g').toString().trim() + '/playwright'); }

const base = process.argv[2] || 'http://localhost:8123/relay-frontier/environment-sandbox/';
const out = process.argv[3] || 'sandbox-shots';
mkdirSync(out, { recursive: true });

const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
const viewports = [
  { name: 'desktop', viewport: { width: 1440, height: 900 } },
  { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
];
for (const vp of viewports) {
  const page = await browser.newPage(vp);
  const errors = [];
  page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver Message')) errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(base + '#open');
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  for (const id of ['open', 'cover', 'split']) {
    await page.evaluate(id => window.relaySandbox.showArena(window.relaySandbox.arenas.findIndex(a => a.id === id)), id);
    await page.waitForTimeout(400);
    const info = await page.evaluate(() => {
      const env = window.relaySandbox.env;
      return { stats: env.stats, spawns: [env.spawns.player, ...env.spawns.enemies].map(s => [s.label, s.valid, s.y]) };
    });
    const bad = info.spawns.filter(s => !s[1]);
    if (bad.length) { failed++; console.log(`FAIL ${vp.name}/${id}: spawns off floor`, bad); }
    console.log(`${vp.name}/${id}`, JSON.stringify(info.stats));
    await page.screenshot({ path: `${out}/${vp.name}-${id}.png` });
  }
  if (errors.length) { failed++; console.log(`FAIL ${vp.name}: console errors`, errors); }
  await page.close();
}
await browser.close();
console.log(failed ? `${failed} problem(s)` : 'Browser smoke test passed');
process.exit(failed ? 1 : 0);
