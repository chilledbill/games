import { EnemyLocomotion } from "./locomotion.js";
import { EnemyDamageReceiver } from "./damageReceiver.js";
import chaser from "./definitions/chaser.js";
import shooter from "./definitions/shooter.js";
import brute from "./definitions/brute.js";
import { Entity } from "../entities/Entity.js";
import { Transform, attachBody } from "../components/body.js";
import { spawnPoint } from "../world/arena.js";
export const registry = new Map(
  [chaser, shooter, brute].map((def) => [def.id, def]),
);
function mergedConfig(base, changes) {
  return {
    ...base,
    ...changes,
    attack: { ...base.attack, ...changes.attack },
    warning: { ...base.warning, ...changes.warning },
  };
}

// Use the same plain-data override format for a variant and a live tuning session.
export function configureEnemy(enemy, changes) {
  const config = mergedConfig(enemy.config, changes);
  if (enemy.health.max !== config.hp) {
    const fraction = enemy.health.current / enemy.health.max;
    enemy.health.max = config.hp;
    enemy.health.current = config.hp * fraction;
  }
  if (enemy.brain.mode === "windup" && enemy.config.attack.windup > 0) {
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
) {
  const def = registry.get(id);
  if (!def) throw new Error("Unknown enemy: " + id);
  const config = mergedConfig(base ?? def.config, overrides);
  const pos = point ?? spawnPoint(playerPose, config.radius, arena);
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
