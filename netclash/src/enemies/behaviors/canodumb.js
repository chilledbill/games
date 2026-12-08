// E02: idle -> deploy cursor -> tracking -> locked -> fire -> recovery.
import { EnemyBrain } from "./EnemyBrain.js";
import { shotPath, circle } from "../../combat/geometry.js";
import { Projectile } from "../../combat/Projectile.js";

export class CanodumbBrain extends EnemyBrain {
  restMode = "idle";
  cursor = null;
  cancel() {
    this.cursor = null;
  }
  destroy() {
    this.cancel();
  }
  lane(enemy, game) {
    return shotPath(enemy.pose, enemy.config.attack, game.arena);
  }
  telegraph(enemy, game) {
    if (this.mode !== "locked") return null;
    return {
      area: this.lane(enemy, game),
      fill: 1 - this.remaining / enemy.config.lockTime,
    };
  }
  debugAreas(enemy, game) {
    const areas = [
      { area: this.lane(enemy, game), live: this.mode === "locked" },
    ];
    if (this.cursor)
      areas.push({
        area: circle(enemy.config.cursor.contactDistance),
        origin: this.cursor,
        live: true,
      });
    return areas;
  }
  step(enemy, game, dt, to) {
    const { config, pose } = enemy;
    const settings = config.cursor;
    switch (this.mode) {
      case "idle":
        pose.a = to.angle;
        if (this.remaining <= 0) {
          this.cursor = { x: pose.x, z: pose.z, speed: settings.speed };
          this.enter("deploy", config.deployTime);
          game.emit("sound", 420, 0.15, "sine", 0.05, 1.5);
        }
        break;
      case "deploy":
        if (this.remaining <= 0) this.enter("tracking", settings.lifetime);
        break;
      case "tracking":
        this.pursue(enemy, game, dt);
        break;
      case "locked":
        if (this.remaining <= 0) this.fire(enemy, game);
        break;
      case "recover":
        if (this.remaining <= 0) this.rest(enemy);
        break;
    }
  }
  // The cursor travels; it never jumps further than its current speed allows.
  pursue(enemy, game, dt) {
    const settings = enemy.config.cursor,
      cursor = this.cursor,
      target = game.player.pose;
    cursor.speed = Math.min(
      settings.maxSpeed,
      cursor.speed + settings.acceleration * dt,
    );
    let dx = target.x - cursor.x,
      dz = target.z - cursor.z;
    const distance = Math.hypot(dx, dz),
      travel = Math.min(distance, cursor.speed * dt);
    if (distance > 0) {
      cursor.x += (dx / distance) * travel;
      cursor.z += (dz / distance) * travel;
    }
    enemy.pose.a = Math.atan2(
      cursor.x - enemy.pose.x,
      cursor.z - enemy.pose.z,
    );
    if (distance - travel <= settings.contactDistance) {
      // Contact fixes the firing direction toward the player's position now.
      enemy.pose.a = Math.atan2(
        target.x - enemy.pose.x,
        target.z - enemy.pose.z,
      );
      this.enter("locked", enemy.config.lockTime);
      game.emit("number", target, "LOCK ON", "#ff5a5a");
      game.emit("sound", 1100, 0.18, "square", 0.06, 1);
    } else if (this.remaining <= 0) {
      this.cursor = null;
      this.enter("recover", enemy.config.attack.recovery);
    }
  }
  fire(enemy, game) {
    game.shots.push(
      new Projectile(this.lane(enemy, game), enemy.config.attack, {
        owner: enemy,
      }),
    );
    this.cursor = null;
    game.emit("sound", 95, 0.3, "sawtooth", 0.1);
    this.enter("recover", enemy.config.attack.recovery);
  }
}
export const createBehavior = () => new CanodumbBrain();
