// Closer to the original Mettaur: never hides, slides to line up with the
// player, then strikes the ground and sends a shockwave down that lane.
// track -> warning -> (shockwave) -> recover -> track
import { EnemyBrain } from "./EnemyBrain.js";
import { shotPath } from "../../combat/geometry.js";
import { Projectile } from "../../combat/Projectile.js";

export class ClassicMettaurBrain extends EnemyBrain {
  restMode = "track";
  wave = null;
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
    const alongZ = Math.abs(to.dz) >= Math.abs(to.dx),
      offset = alongZ ? to.dx : to.dz,
      ahead = Math.abs(alongZ ? to.dz : to.dx);
    pose.a = alongZ
      ? to.dz >= 0
        ? 0
        : Math.PI
      : (to.dx >= 0 ? 1 : -1) * (Math.PI / 2);
    if (Math.abs(offset) > config.alignWithin) {
      const side = Math.sign(offset);
      enemy.locomotion.steer(
        enemy,
        alongZ ? side : 0,
        alongZ ? 0 : side,
        1,
        1,
        game.arena,
        Math.min(config.speed, Math.abs(offset) / dt),
      );
      return;
    }
    // Spotted: lined up, in sight range and no pillar in the way.
    const reach =
      this.lane(enemy, game).length +
      attack.offset +
      attack.hitRadius +
      game.player.collider.radius;
    if (this.remaining > 0 || to.distance > config.sightRange || ahead > reach)
      return;
    this.enter("warning", attack.windup);
    game.emit("sound", 640, 0.12, "triangle", 0.05, 1.6);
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
