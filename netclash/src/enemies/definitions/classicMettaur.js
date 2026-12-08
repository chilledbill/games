import { createBehavior } from "../behaviors/classicMettaur.js";
import { commonParams, spec } from "./common.js";
export default {
  id: "classicMettaur",
  label: "Classic Mettaur",
  createBehavior,
  config: {
    visual: "classicMettaur",
    color: 0xffd23f,
    hp: 40, // BN6
    speed: 2.5,
    radius: 0.45,
    anchored: false,
    spawnRange: 7.5,
    spawnTime: 0.9,
    drag: 8,
    knockbackScale: 0,
    stagger: 0,
    sightRange: 12,
    alignWithin: 0.3, // sideways distance that counts as lined up
    attack: {
      windup: 0.7,
      recovery: 0.85,
      cooldown: 1.4,
      damage: 10, // BN6 Shockwave
      speed: 7,
      lifetime: 4,
      offset: 0.6,
      hitRadius: 0.5,
      bodyHit: true,
    },
    warning: { visible: true, color: 0xff3b3b },
  },
  params: [
    ...commonParams,
    spec("moveSpeed", "Move speed", "speed", 0, 8, 0.1),
    spec("sight", "Sight range", "sightRange", 1, 30, 0.5),
    spec("align", "Lined-up tolerance", "alignWithin", 0.05, 2, 0.05),
    spec("damage", "Shockwave damage", "attack.damage", 0, 100, 1),
    spec("shotSpeed", "Shockwave speed", "attack.speed", 1, 20, 0.5),
    spec("shotRadius", "Shockwave half-width", "attack.hitRadius", 0.1, 2, 0.05),
    spec("warning", "Warning s", "attack.windup", 0.05, 4, 0.05),
    spec("recovery", "Recovery s", "attack.recovery", 0, 5, 0.05),
    spec("wait", "Wait between attacks s", "attack.cooldown", 0, 6, 0.1),
  ],
};
