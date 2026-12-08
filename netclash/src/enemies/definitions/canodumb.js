import { createBehavior } from "../behaviors/canodumb.js";
import { commonParams, spec } from "./common.js";
export default {
  id: "canodumb",
  createBehavior,
  config: {
    visual: "cannon",
    color: 0x6fd08c,
    hp: 60,
    speed: 0,
    radius: 0.55,
    anchored: true,
    spawnRange: 7.5, // random spawns stay on a landscape screen
    spawnTime: 0.9,
    drag: 8,
    knockbackScale: 0,
    stagger: 0,
    deployTime: 0.3,
    lockTime: 0.3,
    cursor: {
      speed: 2,
      acceleration: 5,
      maxSpeed: 8,
      lifetime: 2.5,
      contactDistance: 0.4,
    },
    attack: {
      damage: 20,
      speed: 18,
      hitRadius: 0.35,
      bodyHit: true, // the player's body touching the lane counts
      offset: 0.7,
      lifetime: 4,
      recovery: 1.2,
      cooldown: 1,
    },
    warning: { visible: true, color: 0xff3b3b },
  },
  params: [
    ...commonParams,
    spec("damage", "Shot damage", "attack.damage", 0, 100, 1),
    spec("idle", "Idle s", "attack.cooldown", 0, 6, 0.1),
    spec("deploy", "Deploy s", "deployTime", 0, 3, 0.05),
    spec("cursorSpeed", "Cursor start speed", "cursor.speed", 0, 20, 0.5),
    spec("cursorAcceleration", "Cursor acceleration", "cursor.acceleration", 0, 30, 0.5),
    spec("cursorMaxSpeed", "Cursor max speed", "cursor.maxSpeed", 0.5, 20, 0.5),
    spec("cursorLifetime", "Cursor lifetime s", "cursor.lifetime", 0.2, 8, 0.1),
    spec("contactDistance", "Contact distance", "cursor.contactDistance", 0.05, 2, 0.05),
    spec("lockOn", "Lock-on delay s", "lockTime", 0.05, 2, 0.05),
    spec("shotSpeed", "Shot speed", "attack.speed", 1, 60, 1),
    spec("shotRadius", "Shot radius", "attack.hitRadius", 0.1, 2, 0.05),
    spec("recovery", "Recovery s", "attack.recovery", 0, 5, 0.05),
  ],
};
