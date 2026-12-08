// RETIRED: not playable. Kept for regression tests.
import { createBehavior } from "../behaviors/chaser.js";
export default {
  id: "chaser",
  retired: true,
  createBehavior,
  config: {
    visual: "walker",
    color: 0xff4d8d,
    hp: 40,
    speed: 3.1,
    radius: 0.45,
    spawnTime: 0.9,
    drag: 8,
    knockbackScale: 1,
    stagger: 0.35,
    approachRatio: 0.7,
    engageRatio: 0.85,
    attack: {
      shape: "sector",
      range: 1.7,
      windup: 0.6,
      damage: 10,
      recovery: 0.9,
      cooldown: 0.15,
      arc: 0.85,
      rangeMargin: 0.3,
      arcMargin: 0.1,
    },
    warning: { visible: true, color: 0xff4d8d },
  },
};
