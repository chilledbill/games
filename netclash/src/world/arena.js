import { clamp, rand } from "../core/math.js";
import { Terrain } from "./terrain.js";
// Width and depth are full dimensions. Pillars keep their relative positions.
export function createArena(width = 24, depth = 24) {
  const halfX = width / 2,
    halfZ = depth / 2;
  const pillars = [
    [-5, -5],
    [5, 5],
    [-5, 5],
    [5, -5],
  ].map(([x, z]) => ({ x: (x * halfX) / 12, z: (z * halfZ) / 12, r: 0.85 }));
  const arena = { halfX, halfZ, pillars };
  arena.terrain = new Terrain(arena);
  return arena;
}
export const defaultArena = createArena();
// `far` keeps stationary enemies on screen; `others` stops them stacking.
export function spawnPoint(
  P,
  r,
  arena = defaultArena,
  far = Infinity,
  others = [],
) {
  const { halfX, halfZ, pillars } = arena;
  const clear = Math.min(6, 0.7 * Math.min(halfX, halfZ));
  let x,
    z,
    tries = 0;
  do {
    x = rand(-halfX + 1.5, halfX - 1.5);
    z = rand(-halfZ + 1.5, halfZ - 1.5);
    tries++;
  } while (
    tries < 300 &&
    (Math.hypot(x - P.x, z - P.z) < clear ||
      Math.hypot(x - P.x, z - P.z) > Math.max(far, clear + 1) ||
      pillars.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + r + 0.2) ||
      arena.terrain?.state(x, z) === "hole" ||
      others.some(
        (o) => Math.hypot(x - o.pose.x, z - o.pose.z) < o.collider.radius + r + 0.5,
      ))
  );
  return { x, z };
}
export function collide(o, r, arena = defaultArena) {
  const { halfX, halfZ, pillars } = arena;
  for (const p of pillars) {
    const dx = o.x - p.x,
      dz = o.z - p.z,
      d = Math.hypot(dx, dz),
      min = p.r + r;
    if (d < min && d > 0.001) {
      o.x = p.x + (dx / d) * min;
      o.z = p.z + (dz / d) * min;
    }
  }
  arena.terrain?.push(o);
  o.x = clamp(o.x, -halfX + r + 0.1, halfX - r - 0.1);
  o.z = clamp(o.z, -halfZ + r + 0.1, halfZ - r - 0.1);
}
