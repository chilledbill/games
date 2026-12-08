import { Entity } from "../entities/Entity.js";
import { Transform } from "../components/body.js";
import { applyDamage } from "./damage.js";

class Flight {
  constructor(path, attack, onImpact) {
    this.onImpact = onImpact;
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
    const origin = {
      x: shot.pose.x - dx * attack.speed * 0.1,
      z: shot.pose.z - dz * attack.speed * 0.1,
    };
    const along = (target) =>
      (target.pose.x - path.x) * dx + (target.pose.z - path.z) * dz;
    // Sweep the same rounded corridor that the windup displays, including its end caps.
    const touches = (target, padding) => {
      const nearest = Math.max(start, Math.min(this.travelled, along(target)));
      return (
        path.length > 0 &&
        Math.hypot(
          target.pose.x - path.x - dx * nearest,
          target.pose.z - path.z - dz * nearest,
        ) <
          path.radius + padding
      );
    };

    // Enemy shots test the player's centre; other targets add their body radius.
    const targets = [];
    const body = attack.bodyHit ? game.player.collider.radius : 0;
    if (shot.faction === "enemy" && touches(game.player, body))
      targets.push(game.player);
    // Player shots, or enemy shots with friendly fire, can strike enemies.
    if (shot.faction === "player" || game.tuning.rules.friendlyFire)
      targets.push(
        ...game.enemies.filter(
          (e) => e !== shot.owner && touches(e, e.collider.radius),
        ),
      );
    // The first target along the path takes the shot.
    for (const target of targets.sort((a, b) => along(a) - along(b))) {
      const hit = applyDamage(game, target, origin, attack);
      // A dashing player lets the shot pass through.
      // A guard (helmet) stops the shot without taking damage.
      const stopped = hit || target.brain?.immune?.(target);
      if (target === game.player ? target.dashT <= 0 : stopped) {
        shot.destroy();
        this.onImpact?.(game, target, attack);
        break;
      }
    }
    if (this.travelled >= path.length) shot.destroy();
  }
}
export class Projectile extends Entity {
  // `faction` decides who can be hit; the owner is never hit by its own shot.
  constructor(
    path,
    attack,
    { faction = "enemy", owner = null, onImpact = null } = {},
  ) {
    super();
    this.faction = faction;
    this.owner = owner;
    this.attach("pose", new Transform(path.x, path.z, path.a));
    this.attach("flight", new Flight(path, attack, onImpact));
  }
}
