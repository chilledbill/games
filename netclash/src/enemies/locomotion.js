import { defaultArena, collide } from "../world/arena.js";
export class EnemyLocomotion {
  vx = 0;
  vz = 0;
  steer(enemy, dx, dz, distance, dir, arena = defaultArena) {
    const { pose, config } = enemy;
    this.vx = (dx / distance) * config.speed * dir;
    this.vz = (dz / distance) * config.speed * dir;
    for (const pillar of arena.pillars) {
      const px = pose.x - pillar.x,
        pz = pose.z - pillar.z,
        pd = Math.hypot(px, pz);
      if (dir && pd > 0 && pd < pillar.r + enemy.collider.radius + 0.7) {
        const side = px * dz - pz * dx > 0 ? -1 : 1;
        this.vx -= (pz / pd) * side * config.speed;
        this.vz += (px / pd) * side * config.speed;
      }
    }
  }
  update(enemy, game, dt) {
    const { pose, config } = enemy,
      p = game.player.pose;
    enemy.flash -= dt;
    enemy.motion.advance(pose, this.vx, this.vz, dt, config.drag);
    this.vx = this.vz = 0;
    for (const other of game.enemies) {
      if (enemy === other) continue;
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
      pose.x = p.x + ((pose.x - p.x) / pd) * min;
      pose.z = p.z + ((pose.z - p.z) / pd) * min;
      collide(pose, enemy.collider.radius, game.arena);
    }
  }
}
