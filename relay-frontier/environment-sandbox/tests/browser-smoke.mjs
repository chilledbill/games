// Browser smoke test for the gameplay screen (relay-frontier/game/): loads
// every arena in headless Chrome at desktop and landscape-phone sizes, checks
// for console errors and spawn validity, and saves screenshots.
//   npx http-server <repo root> -p 8123 &
//   node relay-frontier/environment-sandbox/tests/browser-smoke.mjs [baseUrl] [outDir]

import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require(require('node:child_process').execSync('npm root -g').toString().trim() + '/playwright'); }

const base = process.argv[2] || 'http://localhost:8123/relay-frontier/game/';
const out = process.argv[3] || 'game-shots';
mkdirSync(out, { recursive: true });

const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0;
const viewports = [
  { name: 'desktop', viewport: { width: 1600, height: 900 } },
  { name: 'phone', viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  { name: 'ultrawide-phone', viewport: { width: 960, height: 400 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
];
for (const vp of viewports) {
  const page = await browser.newPage(vp);
  const errors = [];
  page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver')) errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(base + '?t=' + Date.now(), { waitUntil: 'commit' });
  await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  for (const a of ['combat', 'open', 'cover', 'split']) {
    await page.evaluate(id => window.relayGame.loadArena(window.relayGame.arenas.findIndex(x => x.id === id)), a);
    await page.waitForTimeout(500);
    const bad = await page.evaluate(() => {
      const env = window.relayGame.state.env;
      return [env.spawns.player, ...env.spawns.enemies].filter(s => !s.valid).map(s => s.label);
    });
    if (bad.length) { failed++; console.log(`FAIL ${vp.name}/${a}: spawns off floor`, bad); }
    await page.screenshot({ path: `${out}/${vp.name}-${a}.png` });
  }
  if (errors.length) { failed++; console.log(`FAIL ${vp.name}: console errors`, errors); }
  console.log(`${vp.name}: ok`);
  await page.close();
}
await browser.close();
console.log(failed ? `${failed} problem(s)` : 'Browser smoke test passed');
process.exit(failed ? 1 : 0);
