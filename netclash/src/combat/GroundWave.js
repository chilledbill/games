// A travelling wave that runs along the floor: pillars and holes stop it.
// Rule: if any part of its width would touch a hole, the whole wave ends there.
import { Projectile } from "./Projectile.js";
import { shotPath } from "./geometry.js";

// The corridor the wave will cover; the same shape is shown as the warning.
export function groundPath(pose, attack, arena) {
  const path = shotPath(pose, attack, arena),
    hole =
      arena.terrain?.reach(path.x, path.z, path.a, path.radius) ?? Infinity;
  path.length = Math.max(0, Math.min(path.length, hole - path.radius));
  return path;
}
export class GroundWave extends Projectile {
  // Ground can collapse while the wave is on its way.
  update(game, dt) {
    const { path, travelled } = this.flight;
    const hole =
      game.arena.terrain?.reach(
        path.x,
        path.z,
        path.a,
        path.radius,
        travelled,
      ) ?? Infinity;
    path.length = Math.max(0, Math.min(path.length, hole - path.radius));
    if (travelled >= path.length) this.destroy();
    else super.update(game, dt);
  }
}
