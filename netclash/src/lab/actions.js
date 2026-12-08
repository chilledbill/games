import { collide, createArena } from "../world/arena.js";
import { configureEnemy } from "../enemies/registry.js";
import { createTuning } from "../config/tuning.js";
import { encounter, presets, stagger } from "../config/encounters.js";
import { cancelChip } from "../player/chips.js";

export const MAX_ENEMIES = 20;

export function spawnEnemies(game, id, count = 1, order = 0) {
  let added = 0;
  while (added < count && game.enemies.length < MAX_ENEMIES) {
    const e = game.spawn(id),
      delay = (order + added) * stagger;
    e.brain.delay = delay;
    game.lab.roster.push({ id, x: e.pose.x, z: e.pose.z, delay });
    added++;
  }
  return added;
}
export function clearEncounter(game) {
  for (const enemy of [...game.enemies]) game.removeEnemy(enemy);
  for (const shot of game.shots) shot.destroy();
  game.shots = [];
  game.lab.roster = [];
  game.lab.wave = 0;
}
// Adds the next survival wave on top of whatever is already there.
export function summonWave(game) {
  if (game.enemies.length >= MAX_ENEMIES) {
    game.emit("banner", "ENEMY LIMIT");
    return;
  }
  const { title, groups } = encounter(++game.lab.wave);
  let order = 0;
  for (const [id, count] of groups)
    order += spawnEnemies(game, id, count, order);
  game.emit("banner", title);
}
// Replaces the current fight with a fixed, repeatable one.
export function loadPreset(game, index) {
  game.lab.roster = presets[index].enemies.map(([id, [x, z]], i) => ({
    id,
    x,
    z,
    delay: i * stagger,
  }));
  game.lab.wave = 0;
  resetEncounter(game);
}
// Fresh player; the same enemies return to the same starting points.
export function resetEncounter(game) {
  game.reset("lab");
  for (const { id, x, z, delay = 0 } of game.lab.roster) {
    const enemy = game.spawn(id, {}, { x, z });
    enemy.brain.delay = delay;
    collide(enemy.pose, enemy.collider.radius, game.arena);
  }
}
// The boss is fought alone, from a fixed starting point.
export const BOSS = "ballast";
export function fightBoss(game) {
  game.lab.roster = [{ id: BOSS, x: 0, z: -7, delay: 0 }];
  game.lab.wave = 0;
  resetEncounter(game);
  return game.enemies[0];
}
const boss = (game) =>
  game.enemies.find((e) => e.type === BOSS) ?? fightBoss(game);
// Jumps to the start of a phase by setting the boss's health.
export function setBossPhase(game, phase) {
  const enemy = boss(game),
    { two, three } = enemy.config.phases;
  const share = phase === 1 ? 1 : phase === 2 ? two : Math.max(0.01, three - 0.01);
  enemy.health.current = enemy.health.max * share;
}
export function forceBossAttack(game, id) {
  boss(game).brain.force(id);
}
export function repairGround(game) {
  game.arena.terrain.reset();
}
export function restoreHealth(game) {
  const p = game.player;
  p.health.current = p.health.max;
  if (game.state === "over") {
    // A throw being aimed at the moment of defeat must not fire on revival.
    cancelChip(game);
    game.state = "play";
    game.hitstop = 0;
    p.inv = 1;
  }
}
function fitActors(game) {
  for (const actor of [game.player, ...game.enemies])
    collide(actor.pose, actor.collider.radius, game.arena);
}
export function resizeArena(game, width, depth) {
  game.lab.width = width;
  game.lab.depth = depth;
  game.arena = createArena(width, depth);
  for (const shot of game.shots) shot.destroy();
  game.shots = [];
  fitActors(game);
}
// Player values are read live. Existing enemies need their copies refreshed.
export function applyTuning(game) {
  game.tuning = game.lab.tuning;
  for (const enemy of game.enemies)
    configureEnemy(enemy, game.tuning.enemies[enemy.type]);
  fitActors(game);
}
export function resetDefaults(game) {
  Object.assign(game.lab, {
    tuning: createTuning(),
    speed: 1,
    invulnerable: false,
    aiPaused: false,
    hitboxes: false,
    states: true,
  });
  resizeArena(game, 24, 24);
  applyTuning(game);
}
