import { enemyArea } from "../../combat/geometry.js";
import { release } from "../../combat/attack.js";

export class CombatBehavior {
  mode = "spawn";
  remaining = 0;
  telegraph(enemy, game) {
    const { attack, warning } = enemy.config;
    if (
      this.mode !== "windup" ||
      attack.windup <= 0 ||
      this.remaining > (warning.duration ?? attack.windup)
    )
      return null;
    return {
      area: enemyArea(enemy, game.arena),
      fill: 1 - this.remaining / attack.windup,
    };
  }
  debugAreas(enemy, game) {
    return [
      {
        area: enemyArea(enemy, game.arena),
        live: this.mode === "windup",
      },
    ];
  }
  init(enemy) {
    this.remaining = enemy.config.spawnTime;
  }
  enter(mode, seconds) {
    this.mode = mode;
    this.remaining = seconds;
  }
  onHit(enemy) {
    if (enemy.config.stagger > 0 && ["chase", "windup"].includes(this.mode))
      this.enter("stun", enemy.config.stagger);
  }
  direction(distance, config) {
    return distance > config.attack.range * config.approachRatio ? 1 : 0;
  }
  aimDuringWindup() {
    return false;
  }
  update(enemy, game, dt) {
    const { config, pose } = enemy,
      p = game.player.pose;
    this.remaining -= dt;
    const dx = p.x - pose.x,
      dz = p.z - pose.z,
      distance = Math.hypot(dx, dz) || 1,
      angle = Math.atan2(dx, dz);

    switch (this.mode) {
      case "spawn":
        if (this.remaining <= 0) this.enter("chase", 0);
        break;
      case "chase": {
        pose.a = angle;
        const dir = this.direction(distance, config);
        enemy.locomotion.steer(enemy, dx, dz, distance, dir, game.arena);
        if (
          distance < config.attack.range * config.engageRatio &&
          this.remaining <= 0
        )
          this.enter("windup", config.attack.windup);
        break;
      }
      case "windup":
        if (this.aimDuringWindup(config)) pose.a = angle;
        if (this.remaining <= 0) {
          release(game, enemy);
          this.enter("recover", config.attack.recovery);
        }
        break;
      case "recover":
      case "stun":
        if (this.remaining <= 0) this.enter("chase", config.attack.cooldown);
        break;
    }
  }
}
