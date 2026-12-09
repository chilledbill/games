/**
 * Pull: reverse wind that drags enemies (and barrels) toward the player,
 * setting up a follow-up Gust or Updraft. A monk counters it with a quick
 * thrust, a braced thug ignores it, and a brute is only dragged a little.
 */
import { game } from '../core/GameState.js';
import { playNoise } from '../core/Audio.js';
import { rand, clamp } from '../core/MathUtil.js';
import { BALANCE, SCENE } from '../config/Balance.js';
import { STATE, isBrute, isOutOfPlay } from '../entities/EnemyTypes.js';
import { addWind } from '../systems/Wind.js';
import { barrelMass } from '../systems/Hazards.js';
import { isInFront } from './Targeting.js';

export function castPull() {
  const player = game.player;
  const rules = BALANCE.pull;
  if (player.pullCooldown > 0 || !player.canAct) return;
  game.stats.uses.pull++;
  player.pullCooldown = rules.cooldown;
  player.cast = rules.castTime;
  player.pulling = rules.effectTime;
  player.lift = false;
  player.pullCast = true;
  playNoise(0.4, 800, 0.35);

  const farEdge = player.x + player.face * rules.range;
  addWind(
    Math.min(player.x, farEdge),
    Math.max(player.x, farEdge),
    player.y - 45,
    player.y + rules.depth,
    -player.face * rules.windAccelX,
    rules.windAccelY,
    rules.windLife
  );
  for (let i = 0; i < 26; i++) {
    game.parts.push({
      x: player.x + player.face * rand(40, rules.range),
      y: player.y - 11 + rand(-18, 18),
      vx: -player.face * rand(150, 290),
      vy: rand(-12, 12),
      life: rand(0.14, 0.3),
      len: rand(4, 12),
      c: i % 3 ? '#bff8ec' : '#ffffff',
    });
  }

  const caught = game.foes
    .filter((enemy) => {
      const ahead = (enemy.x - player.x) * player.face;
      return (
        !isOutOfPlay(enemy) &&
        ahead > -4 &&
        ahead <= rules.range &&
        Math.abs(enemy.y - player.y) <= rules.depth
      );
    })
    .sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x));
  caught.forEach((enemy, index) => dragEnemy(enemy, index));
  dragBarrels(caught.length);
  if (caught.length) game.shake = 2;
}

/** Where a pulled enemy ends up: just in front of the player, in the player's lane. */
function dragEnemy(enemy, index) {
  const player = game.player;
  const rules = BALANCE.pull;
  if (enemy.isGuarding()) {
    if (enemy.state !== STATE.DIVE) enemy.counterPull();
    return;
  }
  if (enemy.isBraced()) {
    enemy.shrugOff();
    return;
  }
  if (isBrute(enemy) && enemy.state !== STATE.FLY) {
    enemy.x +=
      Math.sign(player.x - enemy.x) * Math.min(rules.bruteDragMax, Math.abs(player.x - enemy.x));
    enemy.flash = 0.08;
    return;
  }
  enemy.tx = clamp(
    player.x + player.face * (rules.landingGap + index * rules.landingGapStep),
    SCENE.left,
    SCENE.right
  );
  enemy.ty = player.y;
  if (enemy.state === STATE.FLY) {
    // Airborne enemies are reeled in without touching the ground.
    enemy.reel = rules.dragTime;
    enemy.face = -player.face;
    enemy.vx = enemy.vy = enemy.vz = 0;
    enemy.flash = 0.08;
    enemy.hits.clear();
    return;
  }
  enemy.state = STATE.PULLED;
  enemy.timer = rules.dragTime;
  enemy.face = -player.face;
  enemy.vx = enemy.vy = enemy.vz = 0;
  enemy.rot = 0;
  enemy.flash = 0.08;
}

/** Barrels in front of the player slide in and line up behind the pulled enemies. */
function dragBarrels(caughtCount) {
  const player = game.player;
  const rules = BALANCE.pull;
  game.barrels
    .filter((barrel) => isInFront(barrel, -4, rules.range, rules.depth))
    .forEach((barrel, index) => {
      barrel.reel = rules.dragTime * Math.sqrt(barrelMass(barrel));
      barrel.tx = clamp(
        player.x + player.face * (22 + (caughtCount + index) * 11),
        SCENE.left + 5,
        SCENE.right - 5
      );
      barrel.ty = player.y;
      barrel.vx = barrel.vy = barrel.vz = 0;
    });
}
