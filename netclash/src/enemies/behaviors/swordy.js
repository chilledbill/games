// E03: pursue -> dash -> evaluate -> raise -> commit -> strike -> recover.
import { EnemyBrain } from "./EnemyBrain.js";
import { rect, sector, circle } from "../../combat/geometry.js";
import { strikePlayer } from "../../combat/attack.js";
import { collide } from "../../world/arena.js";
import { blocker } from "../../world/path.js";

export class SwordyBrain extends EnemyBrain {
  restMode = "pursue";
  choice = null; // "long" or "wide", fixed when the dash ends
  dashLeft = 0;
  cancel() {
    this.choice = null;
    this.dashLeft = 0;
  }
  // Planted while the sword is up, so the committed area cannot be shoved.
  anchored() {
    return this.mode === "raise" || this.mode === "commit";
  }
  area(enemy) {
    const { longSword, wideSword } = enemy.config;
    return this.choice === "long"
      ? rect(longSword.length, longSword.width / 2)
      : sector(wideSword.range, wideSword.arc);
  }
  telegraph(enemy) {
    if (!this.anchored()) return null;
    const { windup, lockTime } = enemy.config.attack;
    const left =
      this.remaining +
      (this.mode === "raise" ? Math.min(lockTime, windup) : 0);
    return { area: this.area(enemy), fill: 1 - left / windup };
  }
  debugAreas(enemy, game) {
    if (this.anchored()) return [{ area: this.area(enemy), live: true }];
    const { longSword, wideSword, triggerDiameters } = enemy.config;
    return [
      { area: rect(longSword.length, longSword.width / 2) },
      { area: sector(wideSword.range, wideSword.arc) },
      {
        area: circle(triggerDiameters * game.player.collider.radius * 2),
      },
    ];
  }
  step(enemy, game, dt, to) {
    const { config, pose } = enemy,
      { attack } = config,
      playerSpeed = game.tuning.player.speed;
    if (this.anchored()) enemy.motion.vx = enemy.motion.vz = 0;
    switch (this.mode) {
      case "pursue": {
        pose.a = to.angle;
        const trigger =
          config.triggerDiameters * game.player.collider.radius * 2;
        // No dash through a pillar: walk round until the way is clear.
        if (
          to.distance <= trigger &&
          this.remaining <= 0 &&
          // Already at arm's length: swing, even if a pillar's edge is between.
          (to.distance <= config.stopDistance ||
            !blocker(pose, game.player.pose, enemy.collider.radius, game.arena))
        ) {
          // The dash direction is fixed at launch.
          this.dashLeft = Math.max(0, to.distance - config.stopDistance);
          this.enter("dash", 0);
          game.emit("sound", 300, 0.18, "sawtooth", 0.05, 2.5);
        } else if (to.distance > config.stopDistance)
          enemy.locomotion.steer(
            enemy,
            to.dx,
            to.dz,
            to.distance,
            1,
            game.arena,
            playerSpeed * config.pursuitRatio,
          );
        break;
      }
      case "dash":
        this.dash(enemy, game, dt, playerSpeed * config.dashRatio);
        break;
      case "raise":
        pose.a = to.angle;
        if (this.remaining <= 0)
          this.enter("commit", Math.min(attack.lockTime, attack.windup));
        break;
      case "commit":
        if (this.remaining <= 0) this.strike(enemy, game);
        break;
      case "recover":
        if (this.remaining <= 0) {
          this.choice = null;
          this.rest(enemy);
        }
        break;
    }
  }
  // No damage during the dash. Short sub-steps prevent passing through pillars.
  dash(enemy, game, dt, speed) {
    const { pose, config } = enemy,
      target = game.player.pose;
    let travel = Math.min(this.dashLeft, speed * dt);
    this.dashLeft -= travel;
    const gap = () => Math.hypot(target.x - pose.x, target.z - pose.z);
    while (travel > 1e-9 && gap() > config.stopDistance) {
      const step = Math.min(0.2, travel);
      pose.x += Math.sin(pose.a) * step;
      pose.z += Math.cos(pose.a) * step;
      collide(pose, enemy.collider.radius, game.arena);
      travel -= step;
    }
    game.emit("dashGhost", pose, config.color);
    if (this.dashLeft <= 1e-9 || gap() <= config.stopDistance || speed <= 0)
      this.evaluate(enemy, game);
  }
  // World X/Z: LongSword only when |z| strictly exceeds |x|.
  evaluate(enemy, game) {
    const dx = game.player.pose.x - enemy.pose.x,
      dz = game.player.pose.z - enemy.pose.z,
      { windup, lockTime } = enemy.config.attack;
    this.choice = Math.abs(dz) > Math.abs(dx) ? "long" : "wide";
    this.dashLeft = 0;
    enemy.pose.a = Math.atan2(dx, dz);
    enemy.motion.vx = enemy.motion.vz = 0;
    if (windup > lockTime) this.enter("raise", windup - lockTime);
    else this.enter("commit", windup);
    game.emit("sound", this.choice === "long" ? 520 : 360, 0.15, "square", 0.05);
  }
  strike(enemy, game) {
    const long = this.choice === "long",
      area = this.area(enemy),
      damage = enemy.config[long ? "longSword" : "wideSword"].damage;
    strikePlayer(game, enemy, area, { ...enemy.config.attack, damage });
    if (long) game.emit("rectFlash", enemy.pose, area);
    else game.emit("slash", enemy.pose, area, 0xffffff, 0.5, 0.3);
    game.emit("sound", 200, 0.18, "triangle", 0.09, 0.4);
    this.enter("recover", enemy.config.attack.recovery);
  }
}
export const createBehavior = () => new SwordyBrain();
