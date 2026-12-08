import { collide, createArena } from "../world/arena.js";
import { configureEnemy } from "../enemies/registry.js";
import { createTuning } from "../config/tuning.js";
import { encounter } from "../config/encounters.js";

export const MAX_ENEMIES = 20;

export function spawnEnemies(game, id, count = 1) {
  let added = 0;
  while (added < count && game.enemies.length < MAX_ENEMIES) {
    const e = game.spawn(id);
    game.lab.roster.push({ id, x: e.pose.x, z: e.pose.z });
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
  for (const [id, count] of groups) spawnEnemies(game, id, count);
  game.emit("banner", title);
}
// Fresh player; the same enemies return to the same starting points.
export function resetEncounter(game) {
  game.reset("lab");
  for (const { id, x, z } of game.lab.roster) {
    const enemy = game.spawn(id, {}, { x, z });
    collide(enemy.pose, enemy.collider.radius, game.arena);
  }
}
export function restoreHealth(game) {
  const p = game.player;
  p.health.current = p.health.max;
  if (game.state === "over") {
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
