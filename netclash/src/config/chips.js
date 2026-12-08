// The eight approved chips. Damage is Mega Man Battle Network 6's original
// value: keep it as the default. Geometry and timings are Netclash's own.
const spec = (name, label, path, min, max, step, type) => ({
  name,
  label,
  path,
  min,
  max,
  step,
  type,
});
const common = [
  spec("damage", "Damage", "damage", 0, 500, 1),
  spec("windup", "Windup s", "windup", 0, 2, 0.01),
  spec("recovery", "Recovery s", "recovery", 0, 2, 0.01),
  spec("knockback", "Knockback", "knockback", 0, 60, 1),
];
const aim = spec("assist", "Aim assist cone °", "assist", 0, 90, 1, "angle");
const shot = [
  spec("speed", "Shot speed", "speed", 3, 80, 1),
  spec("range", "Range", "range", 1, 30, 0.5),
  spec("radius", "Shot radius", "hitRadius", 0.05, 2, 0.05),
];
const cone = [
  spec("range", "Reach", "range", 0.5, 8, 0.1),
  spec("angle", "Angle °", "arc", 10, 360, 5, "angle"),
];
const degrees = (full) => (full / 2) * (Math.PI / 180); // stored as half-angle

const slash = (config) => ({
  kind: "slash",
  windup: 0.12,
  recovery: 0.28,
  knockback: 8,
  assist: degrees(30),
  ...config,
});
const projectile = (config) => ({
  kind: "shot",
  offset: 0.6,
  knockback: 0,
  assist: degrees(30),
  ...config,
});

const list = [
  {
    id: "cannon",
    name: "Cannon",
    config: projectile({
      damage: 40,
      windup: 0.25,
      recovery: 0.25,
      speed: 26,
      range: 12,
      hitRadius: 0.3,
      knockback: 6,
      color: 0xffe08a,
      size: 0.28,
    }),
    params: [...common, ...shot, aim],
  },
  {
    id: "sword",
    name: "Sword",
    config: slash({
      damage: 80,
      windup: 0.1,
      recovery: 0.25,
      shape: "sector",
      range: 2.2,
      arc: degrees(70),
    }),
    params: [...common, ...cone, aim],
  },
  {
    id: "widesword",
    name: "WideSword",
    config: slash({
      damage: 80,
      shape: "sector",
      range: 2.4,
      arc: degrees(150),
    }),
    params: [...common, ...cone, aim],
  },
  {
    id: "longsword",
    name: "LongSword",
    config: slash({
      damage: 80,
      shape: "rect",
      length: 4.2,
      width: 1,
      assist: degrees(20),
    }),
    params: [
      ...common,
      spec("length", "Length", "length", 0.5, 12, 0.1),
      spec("width", "Width", "width", 0.2, 4, 0.1),
      aim,
    ],
  },
  {
    id: "minibomb",
    name: "MiniBomb",
    config: {
      kind: "bomb",
      damage: 50,
      windup: 0.12,
      recovery: 0.25,
      knockback: 7,
      flight: 0.55,
      blastRadius: 1.6,
      tapDistance: 4.5,
      maxRange: 7,
      markerSpeed: 10,
      holdTime: 0.2,
    },
    params: [
      ...common,
      spec("blastRadius", "Blast radius", "blastRadius", 0.3, 6, 0.1),
      spec("tapDistance", "Tap throw distance", "tapDistance", 1, 12, 0.5),
      spec("maxRange", "Max aim distance", "maxRange", 1, 15, 0.5),
      spec("markerSpeed", "Marker speed", "markerSpeed", 2, 30, 1),
      spec("holdTime", "Hold to aim s", "holdTime", 0.05, 1, 0.05),
      spec("flight", "Flight s", "flight", 0.1, 2, 0.05),
    ],
  },
  {
    id: "airshot",
    name: "AirShot",
    config: projectile({
      damage: 20,
      windup: 0.08,
      recovery: 0.16,
      speed: 22,
      range: 5,
      hitRadius: 0.45,
      knockback: 18,
      color: 0xd8f6ff,
      size: 0.35,
    }),
    params: [...common, ...shot, aim],
  },
  {
    id: "vulcan1",
    name: "Vulcan1",
    config: projectile({
      damage: 10,
      windup: 0.12,
      recovery: 0.2,
      shots: 3,
      interval: 0.1,
      turnRate: 1.5, // radians per second while firing
      speed: 24,
      range: 9,
      hitRadius: 0.2,
      color: 0xffb257,
      size: 0.15,
    }),
    params: [
      ...common,
      spec("shots", "Projectiles", "shots", 1, 12, 1),
      spec("interval", "Time between s", "interval", 0.02, 0.5, 0.01),
      spec("turnRate", "Turn rate rad/s", "turnRate", 0, 10, 0.1),
      ...shot,
      aim,
    ],
  },
  {
    id: "spreader1",
    name: "Spreader1",
    config: projectile({
      damage: 30,
      windup: 0.18,
      recovery: 0.3,
      speed: 18,
      range: 9,
      hitRadius: 0.3,
      knockback: 4,
      splash: 1.8, // same damage to everything else this close to the target
      color: 0xc9a2ff,
      size: 0.24,
    }),
    params: [
      ...common,
      spec("splash", "Splash radius", "splash", 0, 6, 0.1),
      ...shot,
      aim,
    ],
  },
];

export const chipRegistry = new Map(list.map((chip) => [chip.id, chip]));
// Starting queue for the temporary testing system: one of each.
export const defaultLoadout = [
  "cannon",
  "sword",
  "widesword",
  "longsword",
  "minibomb",
  "airshot",
  "vulcan1",
  "spreader1",
];
