# Relay Frontier changelog

## 2026-12-07 · Walkable character controller

- New `gameplay/` folder, kept separate from the environment code:
  - `controller.js`: pure-JS character controller on the environment collision world. 5 m/s walk with acceleration, wall sliding, floor following, 0.95 m hop (buffered, with coyote time), falling, and respawn below the arena.
  - `player-view.js`: placeholder 1.4 m 3D character with a facing visor, walk bob and a blob shadow.
  - `input.js`: WASD / arrow keys + Space, and on touch screens a floating stick (drag on the left side) plus a Jump button.
- The sandbox spawns the player at the player spawn marker. The camera switch is now Follow (isometric, tracks the player), Overview (whole arena) and 3D orbit (follows the player too). R or the Respawn button returns to the spawn.
- Movement is relative to the camera, so "up" always walks up the screen, including after Q/E rotation.
- Added `gameplay/tests/controller.test.mjs`: 12 headless checks on the real arenas (speed, stopping, wall stop and slide, step and deck hops, 3 m block, catwalk fall and respawn).

## 2026-12-07 · Camera switch moved to the top

- Moved the camera choice to its own "Camera: Isometric | 3D orbit" switch under the layout buttons (above them on phones), so it's easy to find.
- Added version tags to the sandbox's script and stylesheet links so browsers fetch the new files after an update.

## 2026-12-07 · Sandbox 3D orbit view

- Added a "3D orbit view" button (key V) to the environment sandbox: a perspective camera you can orbit, zoom and pan to inspect the 3D models. "Isometric view" returns to the fixed gameplay camera.

## 2026-12-07 · Environment sandbox

- Added `environment-sandbox/`, an environment-only 2.5D test scene built from the 12 terrain GLBs.
- Three switchable layouts: Open (movement), Cover (pillars, perches and low walls) and Split (two platforms and an island joined by narrow routes).
- Fixed orthographic isometric camera (45° yaw, 35° tilt) that fits each layout to the screen, with quarter-turn rotation.
- Environment collision from the GLB collider data: walkable floors, blocking volumes, ground height, body clearance, line of sight and reachability queries in a dependency-free `collision.js`.
- Parapets and corners are generated automatically around every layout, so the playable boundary is always closed.
- Placeholder player and enemy spawn markers, a collision overlay and a tap/click collision probe.
- All modules are drawn with instanced meshes that share the kit's geometry and materials (about 50–85 draw calls per arena). Shadows render only when a layout is built.
- Headless layout checks (`tests/verify-arenas.mjs`) and a headless Chrome smoke test (`tests/browser-smoke.mjs`).
- Linked the sandbox from the games index.

## 2026-12-07 · Terrain kit

- First 12 modular terrain GLBs (01-01 to 01-12), the shared palette, the model generator and the asset viewer.
