import { defaultArena } from "../world/arena.js";
import { angDiff } from "../core/math.js";
export function sector(range, arc) {
  return { shape: "sector", range, arc };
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
