import { createBehavior } from "../behaviors/mettaur.js";
import { commonParams, spec } from "./common.js";
export default {
  id: "mettaur",
  createBehavior,
  config: {
    visual: "mettaur",
    color: 0xffd23f,
    hp: 40,
    speed: 0,
    radius: 0.45,
    anchored: true,
    spawnRange: 7.5, // random spawns stay on a landscape screen
    spawnTime: 0.9,
    drag: 8,
    knockbackScale: 0,
    stagger: 0,
    hideTime: 0.15,
    immunity: {
      helmeted: true,
      warning: false,
      recovery: false,
      hiding: false,
    },
    attack: {
      windup: 0.7,
      recovery: 0.85,
      cooldown: 1.4, // time spent waiting under the helmet
      damage: 10,
      widthDiameters: 2,
      length: 60, // clipped at the arena wall
    },
    warning: { visible: true, color: 0xff3b3b },
  },
  params: [
    ...commonParams,
    spec("damage", "Attack damage", "attack.damage", 0, 100, 1),
    spec("width", "Width (player widths)", "attack.widthDiameters", 0.5, 6, 0.1),
    spec("length", "Max length", "attack.length", 1, 60, 1),
    spec("warning", "Warning s", "attack.windup", 0.05, 4, 0.05),
    spec("recovery", "Exposed recovery s", "attack.recovery", 0, 5, 0.05),
    spec("rehide", "Re-hide s", "hideTime", 0, 2, 0.05),
    spec("helmetWait", "Helmeted wait s", "attack.cooldown", 0, 6, 0.1),
    spec("immuneHelmeted", "Immune: helmeted", "immunity.helmeted", 0, 1, 1, "toggle"),
    spec("immuneWarning", "Immune: warning", "immunity.warning", 0, 1, 1, "toggle"),
    spec("immuneRecovery", "Immune: recovery", "immunity.recovery", 0, 1, 1, "toggle"),
    spec("immuneHiding", "Immune: re-hiding", "immunity.hiding", 0, 1, 1, "toggle"),
  ],
};
