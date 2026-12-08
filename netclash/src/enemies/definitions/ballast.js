import { createBehavior, ATTACKS, ATTACK_NAMES } from "../behaviors/ballast.js";
import { commonParams, spec } from "./common.js";

const common = (id) => {
  const label = (text) => `${ATTACK_NAMES[id]}: ${text}`,
    p = (name, text, min, max, step) =>
      spec(`${id}.${name}`, label(text), `${id}.${name}`, min, max, step);
  return [
    p("damage", "damage", 0, 100, 1),
    p("knockback", "knockback", 0, 50, 1),
    p("windup", "windup s", 0.1, 4, 0.05),
    p("aim", "tracks for s", 0, 4, 0.05),
    p("recovery", "recovery s", 0, 5, 0.05),
    p("cooldown", "cooldown s", 0, 20, 0.1),
  ];
};
const own = (path, label, min, max, step, type) =>
  spec(path, label, path, min, max, step, type);
const shape = {
  shockwave: [
    own("shockwave.range", "Shockwave: range", 2, 40, 0.5),
    own("shockwave.halfWidth", "Shockwave: half-width", 0.2, 4, 0.1),
    own("shockwave.speed", "Shockwave: speed", 2, 30, 0.5),
  ],
  swing: [
    own("swing.range", "Anchor Swing: reach", 1, 8, 0.1),
    own("swing.arc", "Anchor Swing: angle °", 20, 300, 1, "angle"),
    own("meleeRange", "Anchor Swing: used within", 1, 10, 0.1),
  ],
  slam: [
    own("slam.radius", "Deep Slam: area radius", 1, 8, 0.25),
    own("slam.reach", "Deep Slam: used within", 2, 40, 0.5),
    own("slam.cells", "Deep Slam: cells cracked", 0, 30, 1),
    own("maxDamagedCells", "Most damaged cells", 0, 80, 1),
  ],
  throw: [
    own("throw.range", "Anchor Throw: range", 2, 40, 0.5),
    own("throw.halfWidth", "Anchor Throw: half-width", 0.1, 3, 0.05),
    own("throw.speed", "Anchor Throw: speed", 4, 40, 1),
  ],
};

export default {
  id: "ballast",
  label: "Ballast",
  boss: true,
  createBehavior,
  config: {
    visual: "ballast",
    color: 0xc9772f,
    hp: 600,
    speedRatio: 0.65, // of the player's speed
    radius: 1,
    anchored: true, // too heavy to shove
    spawnRange: 9,
    spawnTime: 1.2,
    drag: 8,
    knockbackScale: 0,
    stagger: 0,
    stopDistance: 2,
    meleeRange: 3,
    autoAttack: true,
    phases: { two: 0.7, three: 0.4 },
    phase3Recovery: 0.8,
    maxDamagedCells: 24,
    attack: { cooldown: 0.5 }, // the walk between attacks
    shockwave: {
      damage: 15,
      knockback: 10,
      windup: 0.7,
      aim: 0.35,
      recovery: 1,
      cooldown: 3,
      range: 20,
      halfWidth: 1.1,
      speed: 11,
    },
    swing: {
      damage: 25,
      knockback: 22,
      windup: 0.45,
      aim: 0.15,
      recovery: 1.1,
      cooldown: 1.8,
      range: 3.2,
      arc: 1.22,
    },
    slam: {
      damage: 20,
      knockback: 12,
      windup: 1.2,
      aim: 0,
      recovery: 1.2,
      cooldown: 8,
      radius: 3,
      reach: 14,
      cells: 7,
    },
    throw: {
      damage: 22,
      knockback: 18,
      windup: 0.6,
      aim: 0.35,
      recovery: 0.9,
      cooldown: 4.5,
      range: 20,
      halfWidth: 0.55,
      speed: 18,
    },
    warning: { visible: true, color: 0xff3b3b },
  },
  params: [
    ...commonParams.map((p) =>
      p.name === "health" ? { ...p, max: 3000, step: 10 } : p,
    ),
    own("speedRatio", "Move speed (× player)", 0, 2, 0.05),
    own("attack.cooldown", "Walk between attacks s", 0, 5, 0.05),
    own("autoAttack", "Attacks on its own", 0, 1, 1, "toggle"),
    own("phases.two", "Phase 2 at HP share", 0, 1, 0.05),
    own("phases.three", "Phase 3 below HP share", 0, 1, 0.05),
    own("phase3Recovery", "Phase 3 recovery ×", 0.3, 1.5, 0.05),
    ...ATTACKS.flatMap((id) => [
      ...common(id).filter((p) => id !== "slam" || p.name !== "slam.aim"),
      ...shape[id],
    ]),
  ],
};
