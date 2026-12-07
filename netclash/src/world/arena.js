import { clamp, rand } from "../core/math.js";
export const HALF = 12;
export const pillars = [
  [-5, -5],
  [5, 5],
  [-5, 5],
  [5, -5],
].map(([x, z]) => ({ x, z, r: 0.85 }));
export function spawnPoint(P, r) {
  let x,
    z,
    tries = 0;
  do {
    x = rand(-HALF + 1.5, HALF - 1.5);
    z = rand(-HALF + 1.5, HALF - 1.5);
    tries++;
  } while (
    tries < 40 &&
    (Math.hypot(x - P.x, z - P.z) < 6 ||
      pillars.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + r + 0.2))
  );
  return { x, z };
}
export function collide(o, r) {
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
  o.x = clamp(o.x, -HALF + r + 0.1, HALF - r - 0.1);
  o.z = clamp(o.z, -HALF + r + 0.1, HALF - r - 0.1);
}
