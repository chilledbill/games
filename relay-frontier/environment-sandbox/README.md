# Relay Frontier · Environment sandbox

**Walking around:** WASD or arrow keys to move, Space to jump, R to respawn. On touch screens drag on the left side to move and use the Jump button. The controller lives in `../gameplay/` (see `controller.js`); the environment code here does not depend on it.

Environment-only test scene for Relay Frontier. It builds three arenas from the 12 terrain GLBs in `../assets/models/`, with a fixed orthographic isometric camera, environment collision, and placeholder spawn markers. There is no player controller, enemy logic or combat.

Open `index.html` from any static server (GitHub Pages works as is). Switch layouts with the buttons or keys 1–3, rotate the view in quarter turns with Q/E, switch to a free 3D orbit camera with V (drag to orbit, scroll or pinch to zoom), toggle collision with C and spawn markers with M. Tap or click anywhere to probe the collision world at that spot. A URL hash picks the layout, for example `#split`.

## Files

| File | Role | Depends on |
|---|---|---|
| `arenas.js` | Layout data: ASCII cell maps, props, spawn points | nothing |
| `layout.js` | Compiles a layout into module placements and auto parapets | nothing |
| `collision.js` | Collision world: floors, blockers, line of sight, reachability | `layout.js` |
| `environment.js` | Loads the kit and builds instanced meshes and the collision world | Three.js bundle |
| `debug-layers.js` | Sandbox-only spawn markers, collision overlay and probe marker | Three.js bundle |
| `main.js` | Sandbox app: renderer, camera, lights, UI | everything above |
| `tests/verify-arenas.mjs` | Headless layout and collision checks against the real GLB colliders | Node 18+ |
| `tests/browser-smoke.mjs` | Loads every arena in headless Chrome and saves screenshots | Playwright |

`arenas.js`, `layout.js` and `collision.js` have no Three.js or DOM dependency, so gameplay code (and Node tests) can use them directly. Three.js comes from the existing bundle in `../tools/asset-viewer/vendor/engine.js`, so no second copy is shipped.

## Adding gameplay later

```js
import { arenas } from './arenas.js';
import { compileArena } from './layout.js';
import { loadKit, buildEnvironment } from './environment.js';

const kit = await loadKit();                        // once
const env = buildEnvironment(kit, compileArena(arenas[1]));
scene.add(env.root);                                 // geometry only

env.spawns.player;                                   // {x, y, z}
env.spawns.enemies;                                  // [{x, y, z, label}]
env.collision.probe(x, z, feetY);                    // {ground, walkable, reason, blocker}
env.collision.groundAt(x, z, maxY);                  // highest floor top ≤ maxY
env.collision.hitAt(x, z, feetY, {radius, height});  // first solid box touching the body
env.collision.lineOfSight([x, eyeY, z], [x2, eyeY, z2]);
env.dispose();                                       // before building another arena
```

A character controller can move in X/Z, call `hitAt` to reject or slide, and use `groundAt` for its feet. The default body is 0.6 m wide and 1.4 m tall with a 0.35 m step, matching the kit brief.

## Collision rules

Each GLB stores axis-aligned collider boxes in `extras.colliders`. `collision.js` transforms them with the same position and quarter turn as the model.

- Walkable boxes: their top face is floor. They are also solid, so you cannot walk through a raised deck or under a floating step.
- Blocking boxes: parapets, walls and the sides of raised blocks. They stop movement and line of sight.
- Void: anywhere with no walkable box below. Parapets enclose every layout, so void can only be reached at the two open catwalks in the Split arena, which are left open on purpose.
- Elevation: ground is Y = 0, floating steps are at +0.75 m, raised decks at +1.5 m and double blocks at +3 m. The kit has no ramps yet, so the perches need a 0.75 m hop. Ramp 02-01 can replace a step cell when it is built.

## Layout format

Each layout in `arenas.js` is a grid of 2 m cells. The legend is at the top of that file. Parapets and corners are added automatically on every side that faces void or the edge of the map. Props add straight, broken or L-shaped walls on any cell at that cell's surface height.

## Checks

```
node relay-frontier/environment-sandbox/tests/verify-arenas.mjs
npx http-server . -p 8123 &   # from the repository root
node relay-frontier/environment-sandbox/tests/browser-smoke.mjs
```

The first checks every layout for interpenetrating colliders, spawn points on clear floor, enemy spawns reachable on foot from the player spawn, raised decks reachable with a 0.75 m hop, sealed boundaries, and line of sight through the tall blocks.
