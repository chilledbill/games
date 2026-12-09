/**
 * Replay check: plays scripted fights in a real browser and compares what
 * happens, frame by frame, against a saved recording ("golden" file).
 *
 * Why: unit tests check rules one at a time; this catches anything that changes
 * how the whole game plays or looks (positions, health, states, and a hash of
 * the screen every 20 frames).
 *
 * The included golden.json was recorded from the single-file version of the
 * game before the module refactor, so a passing check means the refactor did
 * not change gameplay or visuals.
 *
 * Needs Playwright:  npm install --no-save playwright && npx playwright install chromium
 *   node tests/replay/replay.mjs check     compare the current build with golden.json
 *   node tests/replay/replay.mjs record    overwrite golden.json (only after an intended change)
 *
 * The run is deterministic: Math.random is seeded, time advances in fixed steps,
 * audio is disabled, and the "player" input comes from a seeded script.
 */
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const GOLDEN = join(dirname(fileURLToPath(import.meta.url)), 'golden.json');
const FRAMES = 1500;
const MODES = ['fight', 'lab', 'A', 'B', 'C'];
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
};

function seededRandom(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Input script: which keys go down, up or are tapped on which frame. */
function buildSchedule(seed) {
  const random = seededRandom(seed);
  const events = {};
  const add = (frame, event) => (events[frame] = events[frame] || []).push(event);
  const directions = ['KeyA', 'KeyD', 'KeyW', 'KeyS'];
  let held = new Set();
  for (let frame = 0; frame < FRAMES; frame++) {
    if (frame % 25 === 0) {
      for (const key of held) add(frame, ['up', key]);
      held = new Set();
      const count = Math.floor(random() * 3);
      for (let i = 0; i < count; i++) {
        const key = directions[Math.floor(random() * 4)];
        if (!held.has(key)) {
          held.add(key);
          add(frame, ['down', key]);
        }
      }
    }
    const roll = random();
    if (roll < 0.05) add(frame, ['tap', 'KeyJ']);
    else if (roll < 0.065) add(frame, ['tap', 'KeyK']);
    else if (roll < 0.08) add(frame, ['tap', 'KeyL']);
    else if (roll < 0.09) add(frame, ['tap', 'KeyI']);
  }
  return events;
}

async function startServer() {
  const server = createServer(async (request, response) => {
    try {
      const path = request.url.split('?')[0];
      const file = join(ROOT, path === '/' ? 'index.html' : path);
      const body = await readFile(file);
      response.writeHead(200, {
        'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
      });
      response.end(body);
    } catch (error) {
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise((resolve) => server.listen(0, resolve));
  return server;
}

async function recordAll() {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const server = await startServer();
  const url = `http://localhost:${server.address().port}/index.html`;
  const browser = await chromium.launch();
  const result = {};
  for (const [index, mode] of MODES.entries()) {
    const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    await page.addInitScript(() => {
      window.AudioContext = undefined;
      window.__raf = null;
      window.requestAnimationFrame = (callback) => {
        window.__raf = callback;
        return 1;
      };
      window.__seed = (seed) => {
        let a = seed;
        Math.random = () => {
          a |= 0;
          a = (a + 0x6d2b79f5) | 0;
          let t = Math.imul(a ^ (a >>> 15), 1 | a);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      };
    });
    await page.goto(url);
    await page.waitForTimeout(800);
    await page.evaluate((m) => {
      window.__seed(1234);
      document.querySelector(`#modes [data-m="${m}"]`).click();
      window.__seed(99);
    }, mode);
    const events = buildSchedule(11 + index);
    const samples = await page.evaluate(
      ({ events, FRAMES }) => {
        const hash = (canvas) => {
          const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
          let h = 2166136261;
          for (let i = 0; i < data.length; i += 4) {
            h ^= data[i] + data[i + 1] * 3 + data[i + 2] * 7;
            h = Math.imul(h, 16777619);
          }
          return (h >>> 0) + ':' + canvas.width;
        };
        const round = (v) => Math.round(v * 1000) / 1000;
        const snapshot = () => {
          const G = window.__wn.game;
          return {
            t: round(G.t),
            area: G.area,
            chain: G.chain,
            kos: G.kos,
            p: [G.player.x, G.player.y, G.player.hp, G.player.dodge, G.player.cast].map(round),
            foes: G.foes.map((f) => [f.kind, round(f.x), round(f.y), round(f.z), f.hp, f.state]),
            barrels: G.barrels.map((b) => [b.type, round(b.x), round(b.y), round(b.z), b.fuse > 0]),
            spikes: G.spikes.map((k) => k.phase),
            arrows: G.arrows.length,
            winds: G.winds.length,
            parts: G.parts.length,
            texts: G.texts.length,
            stats: JSON.stringify(G.stats),
          };
        };
        const canvas = document.getElementById('c');
        const log = [];
        let now = 0;
        for (let frame = 0; frame < FRAMES; frame++) {
          for (const [kind, code] of events[frame] || []) {
            if (kind === 'down' || kind === 'tap')
              window.dispatchEvent(new KeyboardEvent('keydown', { code }));
            if (kind === 'up' || kind === 'tap')
              window.dispatchEvent(new KeyboardEvent('keyup', { code }));
          }
          now += 1000 / 60;
          const callback = window.__raf;
          window.__raf = null;
          callback(now);
          if (frame % 20 === 19) log.push({ f: frame, s: snapshot(), h: hash(canvas) });
        }
        return log;
      },
      { events, FRAMES }
    );
    result[mode] = { rec: samples, errors };
    await page.close();
  }
  await browser.close();
  server.close();
  return result;
}

const command = process.argv[2];
if (command === 'record') {
  const result = await recordAll();
  await writeFile(GOLDEN, JSON.stringify(result));
  console.log('Recorded', GOLDEN);
} else if (command === 'check') {
  const golden = JSON.parse(await readFile(GOLDEN, 'utf8'));
  const current = await recordAll();
  let failed = false;
  for (const mode of MODES) {
    const a = golden[mode].rec;
    const b = current[mode].rec;
    let firstDifference = -1;
    for (let i = 0; i < a.length; i++) {
      if (JSON.stringify(a[i].s) !== JSON.stringify(b[i].s) || a[i].h !== b[i].h) {
        firstDifference = i;
        break;
      }
    }
    const errors = current[mode].errors.length;
    if (firstDifference >= 0 || errors) failed = true;
    console.log(
      mode.padEnd(6),
      firstDifference < 0
        ? 'same as golden'
        : `DIFFERS from golden at frame ${a[firstDifference].f}`,
      errors ? `(${errors} page errors)` : ''
    );
  }
  console.log(failed ? 'REPLAY CHECK FAILED' : 'REPLAY CHECK PASSED');
  process.exit(failed ? 1 : 0);
} else {
  console.log('usage: node tests/replay/replay.mjs check|record');
}
