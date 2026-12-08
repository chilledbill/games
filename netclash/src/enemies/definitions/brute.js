// RETIRED: not playable. Kept for regression tests.
import { createBehavior } from "../behaviors/brute.js";
export default {
  id: "brute",
  retired: true,
  createBehavior,
  config: {
    visual: "walker",
    color: 0xb45cff,
    hp: 190,
    speed: 1.9,
    radius: 0.9,
    spawnTime: 0.9,
    drag: 8,
    knockbackScale: 0.2,
    stagger: 0,
    approachRatio: 0.7,
    engageRatio: 0.85,
    attack: {
      shape: "sector",
      range: 3,
      windup: 1.1,
      damage: 24,
      recovery: 1.4,
      cooldown: 0.15,
      arc: Math.PI,
      rangeMargin: 0.3,
      arcMargin: 0.1,
      impactShake: 0.35,
    },
    warning: { visible: true, color: 0xb45cff },
  },
};
