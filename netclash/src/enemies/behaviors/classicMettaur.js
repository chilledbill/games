// Closer to the original Mettaur: never hides, slides to line up with the
// player, then strikes the ground and sends a shockwave down that lane.
// track -> warning -> (shockwave) -> recover -> track
import { EnemyBrain } from "./EnemyBrain.js";
import { shotPath } from "../../combat/geometry.js";
import { Projectile } from "../../combat/Projectile.js";

const PASS_GAP = 2;

export class ClassicMettaurBrain extends EnemyBrain {
  restMode = "track";
  wave = null;
  passing = null; // lane axis held while walking past a pillar
  lane(enemy, game) {
    return shotPath(enemy.pose, enemy.config.attack, game.arena);
  }
  attacking() {
    return (
      this.mode === "warning" ||
      this.mode === "recover" ||
      (!!this.wave && !this.wave.destroyed)
    );
  }
  telegraph(enemy, game) {
    if (this.mode !== "warning") return null;
    return {
      area: this.lane(enemy, game),
      fill: 1 - this.remaining / enemy.config.attack.windup,
    };
  }
  debugAreas(enemy, game) {
    return [{ area: this.lane(enemy, game), live: this.mode === "warning" }];
  }
  step(enemy, game, dt, to) {
    if (this.mode === "track") this.track(enemy, game, dt, to);
    else if (this.remaining > 0) return;
    else if (this.mode === "warning") this.strike(enemy, game);
    else this.rest(enemy);
  }
  track(enemy, game, dt, to) {
    const { config, pose } = enemy,
      { attack } = config;
    // Only one of them attacks at a time; the others stand still.
    if (
      game.enemies.some(
        (o) =>
          o !== enemy &&
          o.brain instanceof ClassicMettaurBrain &&
          o.brain.attacking(),
      )
    )
      return;
    // Lanes run along the arena grid: pick the axis the player is farther on.
    const alongZ = this.passing ?? Math.abs(to.dz) >= Math.abs(to.dx),
      offset = alongZ ? to.dx : to.dz,
      ahead = Math.abs(alongZ ? to.dz : to.dx);
    pose.a = alongZ
      ? to.dz >= 0
        ? 0
        : Math.PI
      : (to.dx >= 0 ? 1 : -1) * (Math.PI / 2);
    const lined = Math.abs(offset) <= config.alignWithin,
      clear =
        ahead <=
        this.lane(enemy, game).length +
          attack.offset +
          attack.hitRadius +
          game.player.collider.radius;
    if (lined && clear) this.passing = null;
    if (this.passing !== null) {
      // Head for a spot in the lane just short of the player.
      const p = game.player.pose,
        gx = p.x - (alongZ ? 0 : Math.sign(to.dx) * PASS_GAP) - pose.x,
        gz = p.z - (alongZ ? Math.sign(to.dz) * PASS_GAP : 0) - pose.z,
        left = Math.hypot(gx, gz);
      if (left < 0.2 || ahead <= PASS_GAP) this.passing = null;
      else this.walk(enemy, game, dt, gx, gz, left);
      return;
    }
    if (!lined) {
      this.walk(
        enemy,
        game,
        dt,
        alongZ ? offset : 0,
        alongZ ? 0 : offset,
        Math.abs(offset),
      );
      return;
    }
    // Spotted: lined up, in sight range and no pillar in the way.
    if (this.remaining > 0 || to.distance > config.sightRange) return;
    if (!clear) {
      this.passing = alongZ;
      return;
    }
    this.enter("warning", attack.windup);
    game.emit("sound", 640, 0.12, "triangle", 0.05, 1.6);
  }
  walk(enemy, game, dt, dx, dz, distance) {
    enemy.locomotion.steer(
      enemy,
      dx,
      dz,
      distance,
      1,
      game.arena,
      Math.min(enemy.config.speed, distance / dt),
    );
  }
  strike(enemy, game) {
    const { attack } = enemy.config;
    const wave = new Projectile(this.lane(enemy, game), attack, {
      owner: enemy,
    });
    wave.look = { wave: true, width: attack.hitRadius * 2, color: 0xffe27a };
    wave.height = 0.2;
    this.wave = wave;
    game.shots.push(wave);
    game.emit("shake", 0.12);
    game.emit("sound", 130, 0.22, "square", 0.08);
    this.enter("recover", attack.recovery);
  }
}
export const createBehavior = () => new ClassicMettaurBrain();
