import { createBehavior } from "../behaviors/swordy.js";
import { commonParams, spec } from "./common.js";
export default {
  id: "swordy",
  createBehavior,
  config: {
    visual: "swordy",
    color: 0x4aa8ff,
    hp: 80,
    speed: 0, // movement is relative to the player's speed, below
    radius: 0.45,
    spawnTime: 0.9,
    drag: 8,
    knockbackScale: 0.5,
    stagger: 0,
    pursuitRatio: 1.2,
    dashRatio: 3,
    triggerDiameters: 5,
    stopDistance: 1.2,
    attack: {
      windup: 0.6,
      lockTime: 0.45, // final part of the windup, aim and area fixed
      recovery: 0.7,
      cooldown: 0.4,
    },
    longSword: { damage: 15, length: 6, width: 1 },
    wideSword: { damage: 15, range: 2.6, arc: Math.PI / 2 },
    warning: { visible: true, color: 0xff3b3b },
  },
  params: [
    ...commonParams,
    spec("pursuit", "Pursuit (× player speed)", "pursuitRatio", 0, 3, 0.05),
    spec("dashSpeed", "Dash (× player speed)", "dashRatio", 0.5, 8, 0.1),
    spec("triggerRange", "Dash range (player widths)", "triggerDiameters", 1, 15, 0.5),
    spec("stopDistance", "Dash stop distance", "stopDistance", 0.5, 4, 0.1),
    spec("windup", "Windup s", "attack.windup", 0.05, 3, 0.05),
    spec("lockedPortion", "Locked part of windup s", "attack.lockTime", 0.05, 3, 0.05),
    spec("recovery", "Recovery s", "attack.recovery", 0, 5, 0.05),
    spec("cooldown", "Dash cooldown s", "attack.cooldown", 0, 5, 0.05),
    spec("longDamage", "LongSword damage", "longSword.damage", 0, 100, 1),
    spec("longLength", "LongSword length", "longSword.length", 1, 15, 0.1),
    spec("longWidth", "LongSword width", "longSword.width", 0.2, 5, 0.1),
    spec("wideDamage", "WideSword damage", "wideSword.damage", 0, 100, 1),
    spec("wideRange", "WideSword reach", "wideSword.range", 0.5, 8, 0.1),
    spec("wideAngle", "WideSword angle °", "wideSword.arc", 10, 360, 5, "angle"),
  ],
};
