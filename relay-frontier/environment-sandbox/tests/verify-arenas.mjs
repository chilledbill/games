// Headless checks for every sandbox arena. Run from the repository root:
//   node relay-frontier/environment-sandbox/tests/verify-arenas.mjs
// Reads collider data straight from the GLBs, so it tests the real kit.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { arenas } from '../arenas.js';
import { compileArena, CELL } from '../layout.js';
import { createCollisionWorld, placeColliders } from '../collision.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const manifest = JSON.parse(readFileSync(join(root, 'asset-kit/asset_manifest.json'), 'utf8'));
const kit = new Map();
for (const asset of manifest.assets.filter(a => a.category === '01_terrain')) {
  const raw = readFileSync(join(root, 'assets', asset.output));
  const json = JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12)).toString());
  kit.set(asset.id, json.nodes[0].extras.colliders);
}

let failures = 0;
const fail = (arena, msg) => { failures++; console.log(`  FAIL ${arena}: ${msg}`); };
let mark = 0;
const ok = msg => { if (failures === mark) console.log(`  ok   ${msg}`); mark = failures; };

for (const def of arenas) {
  const arena = compileArena(def);
  console.log(`\n${arena.name} (${arena.cols}×${arena.rows} cells, ${arena.placements.length} placements)`);
  mark = failures;
  arena.warnings.forEach(w => fail(def.id, w));
  for (const p of arena.placements) if (!kit.has(p.piece)) fail(def.id, `unknown piece ${p.piece}`);

  const boxes = arena.placements.flatMap(p => placeColliders(p, kit.get(p.piece)));
  const world = createCollisionWorld(boxes, { bounds: arena.bounds });
  ok(`${world.walkable.length} walkable and ${world.blocking.length} blocking colliders`);

  // 1. No two colliders from different placements interpenetrate.
  let overlaps = 0;
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.source === b.source) continue;
    let vol = 1;
    for (let k = 0; k < 3; k++) vol *= Math.max(0, Math.min(a.max[k], b.max[k]) - Math.max(a.min[k], b.min[k]));
    if (vol > 1e-4) {
      overlaps++;
      fail(def.id, `${a.piece} at ${a.source.cell} overlaps ${b.piece} at ${b.source.cell} (${vol.toFixed(3)} m³)`);
    }
  }
  if (!overlaps) ok('no interpenetrating colliders (modules snap edge to edge)');

  // 2. Every spawn stands on a floor with room for a 0.6 m × 1.4 m body.
  const spawns = [arena.spawns.player, ...arena.spawns.enemies];
  for (const s of spawns) {
    const p = world.probe(s.x, s.z);
    if (!p.walkable) fail(def.id, `${s.label} spawn at ${s.x},${s.z} is ${p.reason}`);
    else s.y = p.ground.y;
  }
  if (spawns.every(s => s.y !== undefined)) ok(`all ${spawns.length} spawn markers on walkable floor`);

  // 3. Every enemy spawn can be reached from the player spawn on foot.
  const walk = world.reachable(arena.spawns.player);
  const near = (pts, s) => pts.some(p => Math.hypot(p.x - s.x, p.z - s.z) < 0.3 && Math.abs(p.y - s.y) < 0.4);
  for (const e of arena.spawns.enemies) if (!near(walk.points, e)) fail(def.id, `${e.label} not reachable on foot from player spawn`);
  const area = walk.points.length * 0.0625;
  ok(`${area.toFixed(0)} m² reachable on foot; enemy spawns connected`);

  // 4. Raised decks (+1.5 m) are reachable with a 0.8 m hop via the steps.
  const hop = world.reachable(arena.spawns.player, { step: 0.8 });
  const raised = arena.cells.filter(c => c.char === 'B');
  for (const c of raised) {
    if (!hop.points.some(p => Math.abs(p.x - c.x) < 1 && Math.abs(p.z - c.z) < 1 && p.y > 1.4))
      fail(def.id, `raised deck at ${c.c},${c.r} not reachable with a 0.8 m hop`);
  }
  ok(`${raised.length} raised decks reachable via 0.75 m floating steps`);

  // 5. Sealed boundary: from ground you can only walk into void at catwalks.
  const cellOf = p => [Math.floor((p.x - arena.bounds.minX) / CELL), Math.floor((p.z - arena.bounds.minZ) / CELL)];
  const catwalkNear = ([c, r]) => arena.cells.some(k => k.catwalk && Math.abs(k.c - c) + Math.abs(k.r - r) <= 1);
  const leaks = new Set();
  for (const p of walk.points) {
    for (const [dx, dz] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) {
      if (world.groundAt(p.x + dx, p.z + dz)) continue;
      const cell = cellOf(p);
      if (!catwalkNear(cell)) leaks.add(cell.join(','));
    }
  }
  if (leaks.size) fail(def.id, `walkable floor drops into void at cells ${[...leaks].join(' ')}`);
  else ok('boundary sealed by parapets; only the open catwalks have drop edges');

  // 6. Blockers stop sight lines; open floor does not.
  const eye = 1.2;
  const pillar = arena.cells.find(c => c.char === 'D');
  if (pillar) {
    const a = [pillar.x - 3, eye, pillar.z], b = [pillar.x + 3, eye, pillar.z];
    if (world.lineOfSight(a, b).clear) fail(def.id, 'double block does not block line of sight');
    else ok('double-height block blocks line of sight at eye height');
  }
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll arena checks passed');
process.exit(failures ? 1 : 0);
