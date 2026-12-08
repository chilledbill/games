import { defaultArena } from "../world/arena.js";
import { angDiff } from "../core/math.js";
export function sector(range, arc) {
  return { shape: "sector", range, arc };
}
// A rectangle reaching `length` forward from the origin.
export function rect(length, halfWidth) {
  return { shape: "rect", length, halfWidth };
}
export function boundaryReach(pose, a, arena = defaultArena) {
  let reach = Infinity;
  for (const [start, dir, half] of [
    [pose.x, Math.sin(a), arena.halfX],
    [pose.z, Math.cos(a), arena.halfZ],
  ])
    if (Math.abs(dir) > 1e-9)
      reach = Math.min(reach, ((dir > 0 ? half : -half) - start) / dir);
  return Math.max(0, reach);
}
// True when a circular body touches the shape, so edges count by body radius.
export function overlaps(area, origin, target, radius) {
  const dx = target.x - origin.x,
    dz = target.z - origin.z,
    along = dx * Math.sin(origin.a) + dz * Math.cos(origin.a),
    side = dx * Math.cos(origin.a) - dz * Math.sin(origin.a);
  if (area.shape === "rect")
    return (
      Math.hypot(
        along - Math.max(0, Math.min(area.length, along)),
        side - Math.max(-area.halfWidth, Math.min(area.halfWidth, side)),
      ) < radius
    );
  const distance = Math.hypot(dx, dz);
  if (distance >= area.range + radius) return false;
  if (area.shape === "circle") return true;
  if (Math.abs(Math.atan2(side, along)) <= area.arc) return true;
  // Outside the cone: test against its two straight edges.
  return [-area.arc, area.arc].some((edge) => {
    const u = Math.cos(edge),
      v = Math.sin(edge),
      t = Math.max(0, Math.min(area.range, along * u + side * v));
    return Math.hypot(along - u * t, side - v * t) < radius;
  });
}
export function circle(range) {
  return { shape: "circle", range };
}
export function contains(area, origin, target, padding = 0, closeHit = 0) {
  const dx = target.x - origin.x,
    dz = target.z - origin.z,
    distance = Math.hypot(dx, dz);
  if (distance >= area.range + padding) return false;
  return (
    area.shape === "circle" ||
    distance < closeHit ||
    Math.abs(angDiff(Math.atan2(dx, dz), origin.a)) <= area.arc
  );
}
// Distance along the locked firing direction until the projectile center meets scenery.
export function shotPath(pose, attack, arena = defaultArena) {
  const dx = Math.sin(pose.a),
    dz = Math.cos(pose.a);
  const x = pose.x + dx * attack.offset,
    z = pose.z + dz * attack.offset;
  let length = attack.speed * attack.lifetime;
  for (const [start, dir, half] of [
    [x, dx, arena.halfX],
    [z, dz, arena.halfZ],
  ])
    if (dir)
      length = Math.min(length, ((dir > 0 ? half : -half) - start) / dir);
  for (const p of arena.pillars) {
    const px = p.x - x,
      pz = p.z - z,
      along = px * dx + pz * dz,
      side = px * dz - pz * dx;
    if (Math.abs(side) >= p.r) continue;
    const reach = Math.sqrt(p.r * p.r - side * side);
    if (along + reach > 0)
      length = Math.min(length, Math.max(0, along - reach));
  }
  return {
    shape: "path",
    x,
    z,
    a: pose.a,
    length: Math.max(0, length),
    radius: attack.hitRadius,
  };
}
export function enemyArea(enemy, arena = defaultArena) {
  const attack = enemy.config.attack;
  if (attack.shape === "projectile")
    return shotPath(enemy.pose, attack, arena);
  return sector(
    attack.range + attack.rangeMargin,
    Math.min(Math.PI, attack.arc + attack.arcMargin),
  );
}
