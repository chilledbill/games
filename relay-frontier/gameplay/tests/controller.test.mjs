// Headless controller checks against the real arenas and GLB colliders.
//   node relay-frontier/gameplay/tests/controller.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { arenas } from '../../environment-sandbox/arenas.js';
import { compileArena, CELL } from '../../environment-sandbox/layout.js';
import { createCollisionWorld, placeColliders } from '../../environment-sandbox/collision.js';
import { createController } from '../controller.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const manifest = JSON.parse(readFileSync(join(root, 'asset-kit/asset_manifest.json'), 'utf8'));
const kit = new Map();
for (const a of manifest.assets.filter(a => a.category === '01_terrain')) {
  const raw = readFileSync(join(root, 'assets', a.output));
  kit.set(a.id, JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12)).toString()).nodes[0].extras.colliders);
}
function world(id) {
  const arena = compileArena(arenas.find(a => a.id === id));
  const boxes = arena.placements.flatMap(p => placeColliders(p, kit.get(p.piece)));
  return { arena, w: createCollisionWorld(boxes, { bounds: arena.bounds }) };
}
const cell = (arena, c, r) => ({ x: (c - (arena.cols - 1) / 2) * CELL, z: (r - (arena.rows - 1) / 2) * CELL });
const run = (ctl, secs, input) => { for (let t = 0; t < secs; t += 1 / 60) ctl.update(1 / 60, input); return ctl.state; };

let failed = 0;
const check = (ok, msg) => { console.log((ok ? '  ok   ' : '  FAIL ') + msg); if (!ok) failed++; };

{ // Open floor: full speed walking, stops on release.
  const { arena, w } = world('open');
  const ctl = createController(w, { ...cell(arena, 3, 6) });
  const z0 = ctl.state.z;
  run(ctl, 1, { z: -1 });
  check(Math.abs(z0 - ctl.state.z - 4.8) < 0.4 && ctl.state.grounded, `walks ~5 m/s on open floor (moved ${(z0 - ctl.state.z).toFixed(2)} m)`);
  run(ctl, 0.3, {});
  check(ctl.state.speed === 0, 'stops when input is released');
}
{ // Boundary parapet stops the body; sliding along it keeps moving.
  const { arena, w } = world('open');
  const ctl = createController(w, { ...cell(arena, 3, 6) });
  run(ctl, 3, { z: 1 });
  const edge = arena.bounds.maxZ - 0.25;
  check(ctl.state.z <= edge - 0.3 + 1e-6 && ctl.state.z > edge - 0.4, `parapet stops the body at its surface (z ${ctl.state.z.toFixed(2)}, wall face ${edge})`);
  const x0 = ctl.state.x;
  run(ctl, 0.5, { x: 0.7, z: 0.7 });
  check(ctl.state.x - x0 > 1.2, 'slides along the wall when pushing diagonally');
}
{ // Steps and decks: blocked on foot, reachable by hopping.
  const { arena, w } = world('open');
  const start = cell(arena, 3, 1);               // floor east of the step at (2,1)
  const ctl = createController(w, start);
  run(ctl, 1.5, { x: -1 });
  check(ctl.state.y === 0 && ctl.state.x > cell(arena, 2, 1).x + 1, 'cannot walk onto the 0.75 m floating step');
  ctl.update(1 / 60, { x: -1, jump: true }); run(ctl, 0.8, { x: -1 });
  check(Math.abs(ctl.state.y - 0.75) < 1e-6 && ctl.state.grounded, `hop lands on the floating step (y ${ctl.state.y.toFixed(2)})`);
  ctl.update(1 / 60, { x: -1 }); ctl.update(1 / 60, { x: -1, jump: true }); run(ctl, 0.45, { x: -1 }); run(ctl, 0.5, {});
  check(Math.abs(ctl.state.y - 1.5) < 1e-6 && ctl.state.grounded, `second hop reaches the raised deck (y ${ctl.state.y.toFixed(2)})`);
  run(ctl, 1.5, { x: 1 });
  check(ctl.state.y === 0 && ctl.state.grounded, 'walking off the deck drops back to the floor');
}
{ // Raised block side is a wall.
  const { arena, w } = world('cover');
  const b = cell(arena, 4, 4);                    // centre double block
  const ctl = createController(w, { x: b.x, z: b.z + 3 });
  run(ctl, 2, { z: -1 });
  check(ctl.state.z >= b.z + 1 + 0.3 - 1e-6, `double block stops the body (z ${ctl.state.z.toFixed(2)})`);
  ctl.update(1 / 60, { z: -1, jump: true }); run(ctl, 1, { z: -1 });
  check(ctl.state.y === 0, 'a hop cannot climb the 3 m block');
}
{ // Open catwalk: stepping off the side falls into the void and respawns.
  const { arena, w } = world('split');
  const spawn = { ...arena.spawns.player };
  const ctl = createController(w, spawn);
  ctl.respawn(cell(arena, 4, 4));
  check(ctl.state.grounded && ctl.state.y === 0, 'stands on the half-width catwalk');
  for (let t = 0; t < 3 && !ctl.state.respawns; t += 1 / 60) ctl.update(1 / 60, { z: 1 });
  check(ctl.state.respawns === 1 && Math.hypot(ctl.state.x - spawn.x, ctl.state.z - spawn.z) < 1e-6, 'falls off the catwalk edge and respawns at the player spawn');
}
console.log(failed ? `${failed} controller check(s) failed` : 'All controller checks passed');
process.exit(failed ? 1 : 0);
