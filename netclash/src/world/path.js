// Routing around obstacles. Holes are handled by the terrain. Pillars are circles,
// so heading for the edge of the first one in the way is enough to get round it.
import { angDiff } from "../core/math.js";

const MARGIN = 0.15;
// The first pillar a body of `radius` would run into on the way to `to`.
export function blocker(from, to, radius, arena) {
  const dx = to.x - from.x,
    dz = to.z - from.z,
    length = Math.hypot(dx, dz);
  let first = null,
    nearest = length;
  for (const p of arena.pillars) {
    const px = p.x - from.x,
      pz = p.z - from.z,
      along = (px * dx + pz * dz) / length,
      side = (px * dz - pz * dx) / length;
    if (along > 0 && along < nearest && Math.abs(side) < p.r + radius) {
      first = p;
      nearest = along;
    }
  }
  return first;
}
// Unit direction to walk now. `memory` keeps the chosen side of a pillar, so a
// body directly behind one does not dither between left and right.
export function route(from, to, radius, arena, memory) {
  // With holes about, pillar steering could press into one, so anything in the
  // way is routed round over the cells instead.
  const terrain = arena.terrain;
  if (
    terrain?.count("hole") &&
    (terrain.blocks(from, to) || blocker(from, to, radius, arena))
  ) {
    const step = terrain.waypoint(
      from,
      to,
      radius,
      // A little slack, so a body grazing a pillar can still head past it.
      (p) => !blocker(from, p, radius - 0.15, arena),
    );
    if (step) {
      const length = Math.hypot(step.x - from.x, step.z - from.z) || 1;
      memory.pillar = null;
      return { x: (step.x - from.x) / length, z: (step.z - from.z) / length };
    }
  }
  const target = Math.atan2(to.x - from.x, to.z - from.z);
  const pillar = blocker(from, to, radius + MARGIN, arena);
  let heading = target;
  if (!pillar) memory.pillar = null;
  else {
    const px = pillar.x - from.x,
      pz = pillar.z - from.z,
      distance = Math.hypot(px, pz),
      clear = pillar.r + radius + MARGIN,
      centre = Math.atan2(px, pz),
      turn = distance > clear ? Math.asin(clear / distance) : Math.PI / 2;
    if (memory.pillar !== pillar) {
      memory.pillar = pillar;
      memory.side = angDiff(target, centre) < 0 ? -1 : 1;
    }
    // Take the other side if this one leads out of the arena.
    const outside = (side) => {
      const a = centre + side * turn,
        reach = Math.max(1, distance);
      return (
        Math.abs(from.x + Math.sin(a) * reach) > arena.halfX - radius ||
        Math.abs(from.z + Math.cos(a) * reach) > arena.halfZ - radius
      );
    };
    if (outside(memory.side) && !outside(-memory.side)) memory.side *= -1;
    heading = centre + memory.side * turn;
  }
  return { x: Math.sin(heading), z: Math.cos(heading) };
}
