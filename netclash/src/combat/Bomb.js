// A lobbed bomb: ignores cover on the way and bursts where it lands.
import { Entity } from "../entities/Entity.js";
import { Transform } from "../components/body.js";
import { circle } from "./geometry.js";
import { strikeBodies } from "./attack.js";

class Lob {
  constructor(from, target, attack) {
    this.from = { x: from.x, z: from.z };
    this.target = { ...target };
    this.attack = { ...attack };
    this.path = { radius: 0.2 };
    this.time = 0;
  }
  update(bomb, game, dt) {
    this.time += dt;
    const { from, target, attack } = this,
      k = Math.min(1, this.time / attack.flight);
    bomb.pose.x = from.x + (target.x - from.x) * k;
    bomb.pose.z = from.z + (target.z - from.z) * k;
    bomb.height = 0.9 * (1 - k) + 0.2 + Math.sin(Math.PI * k) * 2.4;
    if (k < 1) return;
    game.emit("blast", target, attack.blastRadius);
    game.emit("sound", 90, 0.35, "sawtooth", 0.1);
    game.emit("shake", 0.25);
    strikeBodies(
      game,
      { ...target, a: 0 },
      circle(attack.blastRadius),
      attack,
    );
    bomb.destroy();
  }
}
export class Bomb extends Entity {
  faction = "player";
  look = { color: 0x39445f, size: 0.24 };
  height = 0.9;
  constructor(from, target, attack) {
    super();
    this.attach("pose", new Transform(from.x, from.z));
    this.attach("flight", new Lob(from, target, attack));
  }
}
