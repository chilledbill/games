import { EnemyLocomotion } from "./locomotion.js";
import { EnemyDamageReceiver } from "./damageReceiver.js";
import chaser from "./definitions/chaser.js";
import shooter from "./definitions/shooter.js";
import brute from "./definitions/brute.js";
import mettaur from "./definitions/mettaur.js";
import canodumb from "./definitions/canodumb.js";
import swordy from "./definitions/swordy.js";
import classicMettaur from "./definitions/classicMettaur.js";
import ballast from "./definitions/ballast.js";
import { Entity } from "../entities/Entity.js";
import { Transform, attachBody } from "../components/body.js";
import { spawnPoint } from "../world/arena.js";
// Only entries here can be spawned.
export const registry = new Map(
  [mettaur, canodumb, swordy, classicMettaur, ballast].map((def) => [def.id, def]),
);
// RETIRED generic enemies. Kept for their regression tests, never registered.
export const retired = [chaser, shooter, brute];

// Copies every nested group, so instances never share editable data.
function mergedConfig(base, changes = {}) {
  const out = { ...base, ...changes };
  for (const [key, value] of Object.entries(base))
    if (value && typeof value === "object")
      out[key] = mergedConfig(value, changes[key]);
  return out;
}

// Use the same plain-data override format for a variant and a live tuning session.
export function configureEnemy(enemy, changes) {
  const config = mergedConfig(enemy.config, changes);
  if (enemy.health.max !== config.hp) {
    const fraction = enemy.health.current / enemy.health.max;
    enemy.health.max = config.hp;
    enemy.health.current = config.hp * fraction;
  }
  if (
    ["windup", "warning"].includes(enemy.brain.mode) &&
    enemy.config.attack.windup > 0
  ) {
    enemy.brain.remaining *= config.attack.windup / enemy.config.attack.windup;
  }
  enemy.collider.radius = config.radius;
  enemy.config = config;
  return config;
}
// `base` is the encounter's tuned copy of the definition, when it has one.
export function createEnemy(
  id,
  playerPose,
  overrides = {},
  point,
  arena,
  base,
  others,
) {
  const def = registry.get(id);
  if (!def) throw new Error("Unknown enemy: " + id);
  const config = mergedConfig(base ?? def.config, overrides);
  const pos =
    point ??
    spawnPoint(playerPose, config.radius, arena, config.spawnRange, others);
  const enemy = new Entity();
  enemy.type = id;
  enemy.config = config;
  enemy.flash = 0;
  attachBody(enemy, new Transform(pos.x, pos.z), config.hp, config.radius);
  enemy.attach("receiver", new EnemyDamageReceiver());
  enemy.attach("brain", def.createBehavior());
  enemy.attach("locomotion", new EnemyLocomotion());
  return enemy;
}
