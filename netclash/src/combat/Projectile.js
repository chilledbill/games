import { Entity } from "../entities/Entity.js";
import { Transform } from "../components/body.js";
import { applyDamage } from "./damage.js";

class Flight {
  constructor(path, attack) {
    this.path = path;
    this.attack = { ...attack };
    this.travelled = 0;
  }
  update(shot, game, dt) {
    const { path, attack } = this,
      start = this.travelled;
    this.travelled = Math.min(path.length, start + attack.speed * dt);
    const dx = Math.sin(path.a),
      dz = Math.cos(path.a);
    shot.pose.x = path.x + dx * this.travelled;
    shot.pose.z = path.z + dz * this.travelled;

    // Sweep the same rounded corridor that the windup displays, including its end caps.
    const player = game.player.pose;
    const along = (player.x - path.x) * dx + (player.z - path.z) * dz;
    const nearest = Math.max(start, Math.min(this.travelled, along));
    if (
      path.length > 0 &&
      Math.hypot(
        player.x - path.x - dx * nearest,
        player.z - path.z - dz * nearest,
      ) < path.radius
    ) {
      applyDamage(
        game,
        game.player,
        {
          x: shot.pose.x - dx * attack.speed * 0.1,
          z: shot.pose.z - dz * attack.speed * 0.1,
        },
        attack,
      );
      if (game.player.dashT <= 0) shot.destroy();
    }
    if (this.travelled >= path.length) shot.destroy();
  }
}
export class Projectile extends Entity {
  constructor(path, attack) {
    super();
    this.attach("pose", new Transform(path.x, path.z, path.a));
    this.attach("flight", new Flight(path, attack));
  }
}
