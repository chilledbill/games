import { registry } from "../enemies/registry.js";
import { chipRegistry } from "../config/chips.js";
// One table drives the sliders, JSON export, import validation and clamping.
// Values are in the units shown on screen; get/set convert to simulation units.
const DEG = 180 / Math.PI;
const plain = (key, label, min, max, step, target, field) => ({
  key,
  label,
  min,
  max,
  step,
  get: (t) => target(t)[field],
  set: (t, v) => (target(t)[field] = v),
});
// Simulation arcs are half-angles in radians; the lab shows the full cone.
const angle = (key, label, min, target, field, max = 360) => ({
  key,
  label,
  min,
  max,
  step: 1,
  get: (t) => target(t)[field] * 2 * DEG,
  set: (t, v) => (target(t)[field] = v / 2 / DEG),
});

const toggle = (key, label, target, field) => ({
  key,
  label,
  type: "toggle",
  get: (t) => target(t)[field],
  set: (t, v) => (target(t)[field] = v),
});

const blaster = (t) => t.blaster,
  rules = (t) => t.rules;
const player = (t) => t.player,
  sword = (t) => t.sword,
  dash = (t) => t.dash;

export const playerGroups = [
  {
    title: "Movement",
    params: [
      plain("player.moveSpeed", "Move speed", 1, 15, 0.1, player, "speed"),
    ],
  },
  ...[0, 1, 2].map((i) => {
    const hit = (t) => t.combo[i],
      key = (name) => `sword.hit${i + 1}.${name}`;
    return {
      title: `Sword hit ${i + 1}`,
      params: [
        plain(key("damage"), "Damage", 0, 200, 1, hit, "damage"),
        plain(key("range"), "Range", 0.5, 6, 0.1, hit, "range"),
        angle(key("angleDeg"), "Attack angle °", 10, hit, "arc"),
        plain(key("lunge"), "Lunge speed", 0, 30, 0.5, hit, "lunge"),
        plain(key("recovery"), "Recovery s", 0.02, 1.5, 0.01, hit, "recovery"),
      ],
    };
  }),
  {
    title: "Targeting assist",
    params: [
      {
        key: "assist.enabled",
        label: "Assist on",
        type: "toggle",
        get: (t) => t.sword.assist,
        set: (t, v) => (t.sword.assist = v),
      },
      plain("assist.extraReach", "Extra reach", 0, 6, 0.1, sword, "assistRange"),
      angle("assist.angleDeg", "Assist cone °", 0, sword, "assistAngle"),
    ],
  },
  {
    title: "Blaster",
    params: [
      plain("blaster.damage", "Damage", 0, 50, 0.5, blaster, "damage"),
      plain("blaster.fireRate", "Shots per s", 0.5, 12, 0.5, blaster, "fireRate"),
      plain("blaster.shotSpeed", "Shot speed", 5, 40, 1, blaster, "speed"),
      plain("blaster.range", "Range", 2, 20, 0.5, blaster, "range"),
      plain("blaster.hitRadius", "Shot radius", 0.05, 1, 0.05, blaster, "hitRadius"),
      plain(
        "blaster.moveWhileFiring",
        "Move while firing ×",
        0,
        1,
        0.05,
        blaster,
        "moveMultiplier",
      ),
      toggle("blaster.aimAssist", "Aim assist", blaster, "assist"),
      // Capped well below a full circle: no omnidirectional targeting.
      angle("blaster.assistAngleDeg", "Assist cone °", 0, blaster, "assistAngle", 90),
      toggle("blaster.interrupts", "Shots interrupt enemies", blaster, "interrupts"),
      toggle("rules.friendlyFire", "Enemy friendly fire", rules, "friendlyFire"),
    ],
  },
  {
    title: "Dash",
    params: [
      plain("dash.speed", "Speed", 0, 40, 0.5, dash, "speed"),
      plain("dash.duration", "Duration s", 0.05, 0.6, 0.01, dash, "duration"),
      plain("dash.cooldown", "Cooldown s", 0, 3, 0.05, dash, "cooldown"),
      plain(
        "dash.invulnerability",
        "Invulnerability s",
        0,
        1,
        0.01,
        dash,
        "invulnerability",
      ),
    ],
  },
];

// Builds a slider or toggle from a definition's own parameter list.
function fromSpec(id, s, group = "enemies") {
  const path = s.path.split("."),
    field = path.pop(),
    target = (t) => path.reduce((o, part) => o[part], t[group][id]),
    key = `${group}.${id}.${s.name}`;
  if (s.type === "toggle") return toggle(key, s.label, target, field);
  if (s.type === "angle")
    return angle(key, s.label, s.min, target, field, s.max);
  if (s.type === "resistance")
    return {
      ...plain(key, s.label, s.min, s.max, s.step, target, field),
      get: (t) => 1 - target(t)[field],
      set: (t, v) => (target(t)[field] = 1 - v),
    };
  return plain(key, s.label, s.min, s.max, s.step, target, field);
}
export function enemyParams(id, config) {
  const own = registry.get(id)?.params;
  if (own) return own.map((s) => fromSpec(id, s));
  // Generic list, used only by the retired enemies' tests.
  const body = (t) => t.enemies[id],
    attack = (t) => t.enemies[id].attack,
    key = (name) => `enemies.${id}.${name}`;
  const shot = config.attack.shape === "projectile";
  return [
    plain(key("health"), "Health", 1, 1000, 1, body, "hp"),
    plain(key("moveSpeed"), "Move speed", 0, 12, 0.1, body, "speed"),
    plain(key("bodyRadius"), "Body radius", 0.3, 1.5, 0.05, body, "radius"),
    plain(key("damage"), "Attack damage", 0, 100, 1, attack, "damage"),
    plain(
      key("range"),
      shot ? "Engage range" : "Attack range",
      0.5,
      15,
      0.1,
      attack,
      "range",
    ),
    ...(shot
      ? [
          plain(key("shotSpeed"), "Shot speed", 1, 30, 0.5, attack, "speed"),
          plain(
            key("shotLifetime"),
            "Shot lifetime s",
            0.2,
            5,
            0.1,
            attack,
            "lifetime",
          ),
          plain(
            key("shotRadius"),
            "Shot hit radius",
            0.1,
            2,
            0.05,
            attack,
            "hitRadius",
          ),
        ]
      : [angle(key("angleDeg"), "Attack angle °", 10, attack, "arc")]),
    ...(config.preferredDistance === undefined
      ? []
      : [
          plain(
            key("preferredDistance"),
            "Preferred distance",
            0,
            15,
            0.1,
            body,
            "preferredDistance",
          ),
          plain(
            key("retreatDistance"),
            "Retreat distance",
            0,
            15,
            0.1,
            body,
            "retreatDistance",
          ),
        ]),
    plain(key("windup"), "Windup s", 0.05, 4, 0.05, attack, "windup"),
    plain(key("recovery"), "Recovery s", 0, 5, 0.05, attack, "recovery"),
    plain(key("cooldown"), "Cooldown s", 0, 5, 0.05, attack, "cooldown"),
    {
      key: key("knockbackResistance"),
      label: "Knockback resist",
      min: 0,
      max: 1,
      step: 0.05,
      get: (t) => 1 - t.enemies[id].knockbackScale,
      set: (t, v) => (t.enemies[id].knockbackScale = 1 - v),
    },
    plain(key("hitstun"), "Hitstun s", 0, 2, 0.05, body, "stagger"),
  ];
}
export function chipParams(id) {
  return chipRegistry.get(id).params.map((s) => fromSpec(id, s, "chips"));
}
export function allParams(tuning) {
  return [
    ...playerGroups.flatMap((g) => g.params),
    ...Object.keys(tuning.chips ?? {}).flatMap(chipParams),
    ...Object.entries(tuning.enemies).flatMap(([id, c]) => enemyParams(id, c)),
  ];
}
// Encounter-wide settings that travel with an exported configuration.
const setting = (field, label, min, max, step) => ({
  key: field === "speed" ? "simulation.speed" : `arena.${field}`,
  field,
  label,
  min,
  max,
  step,
});
export const speedSetting = setting("speed", "Sim speed ×", 0.1, 2, 0.05);
export const arenaSettings = [
  setting("width", "Arena width", 12, 40, 1),
  setting("depth", "Arena depth", 12, 40, 1),
];
