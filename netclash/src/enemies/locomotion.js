import { defaultArena, collide } from "../world/arena.js";
import { route } from "../world/path.js";
export class EnemyLocomotion {
  vx = 0;
  vz = 0;
  path = {}; // which side of a pillar this body is going round
  // (dx, dz) leads to the goal; `dir` 1 approaches it, -1 backs away.
  steer(enemy, dx, dz, distance, dir, arena = defaultArena, speed) {
    const { pose, config } = enemy;
    speed ??= config.speed;
    if (dir > 0) {
      const goal = { x: pose.x + dx, z: pose.z + dz };
      const way = route(pose, goal, enemy.collider.radius, arena, this.path);
      this.vx = way.x * speed;
      this.vz = way.z * speed;
      return;
    }
    this.vx = (dx / distance) * speed * dir;
    this.vz = (dz / distance) * speed * dir;
    for (const pillar of arena.pillars) {
      const px = pose.x - pillar.x,
        pz = pose.z - pillar.z,
        pd = Math.hypot(px, pz);
      if (dir && pd > 0 && pd < pillar.r + enemy.collider.radius + 0.7) {
        const side = px * dz - pz * dx > 0 ? -1 : 1;
        this.vx -= (pz / pd) * side * speed;
        this.vz += (px / pd) * side * speed;
      }
    }
  }
  update(enemy, game, dt) {
    const { pose, config } = enemy,
      p = game.player.pose;
    enemy.flash -= dt;
    enemy.motion.advance(pose, this.vx, this.vz, dt, config.drag);
    this.vx = this.vz = 0;
    // Anchored enemies are never shoved; the player is moved off them instead.
    const anchored = config.anchored || enemy.brain.anchored?.(enemy);
    for (const other of game.enemies) {
      if (enemy === other || anchored) continue;
      const sx = pose.x - other.pose.x,
        sz = pose.z - other.pose.z,
        sd = Math.hypot(sx, sz),
        min = enemy.collider.radius + other.collider.radius;
      if (sd < min && sd > 0.001) {
        const push = (min - sd) * 0.5;
        pose.x += (sx / sd) * push;
        pose.z += (sz / sd) * push;
      }
    }
    collide(pose, enemy.collider.radius, game.arena);
    const pd = Math.hypot(pose.x - p.x, pose.z - p.z),
      min = enemy.collider.radius + 0.35;
    if (
      enemy.brain.mode !== "spawn" &&
      game.player.dashT <= 0 &&
      pd < min &&
      pd > 0.001
    ) {
      if (anchored) {
        p.x = pose.x + ((p.x - pose.x) / pd) * min;
        p.z = pose.z + ((p.z - pose.z) / pd) * min;
        collide(p, game.player.collider.radius, game.arena);
      } else {
        pose.x = p.x + ((pose.x - p.x) / pd) * min;
        pose.z = p.z + ((pose.z - p.z) / pd) * min;
        collide(pose, enemy.collider.radius, game.arena);
      }
    }
  }
}
