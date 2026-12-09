/**
 * Updraft (LIFT): a column of rising air just ahead of the player. Launches
 * enemies straight up for a juggle, and lifts barrels and arrows. The monk
 * counters it with a dive; braced thugs ignore it.
 */
import { game } from '../core/GameState.js';
import { playNoise } from '../core/Audio.js';
import { rand } from '../core/MathUtil.js';
import { BALANCE, tuning } from '../config/Balance.js';
import { STATE, isBrute, isOutOfPlay } from '../entities/EnemyTypes.js';
import { addWind } from '../systems/Wind.js';
import { launch, hurt } from '../systems/Combat.js';
import { barrelMass } from '../systems/Hazards.js';
import { isInFront } from './Targeting.js';

export function castUpdraft() {
  const player = game.player;
  const rules = BALANCE.updraft;
  if (player.updraftCooldown > 0 || !player.canAct) return;
  game.stats.uses.lift++;
  player.updraftCooldown = rules.cooldown;
  player.pullCast = false;
  player.cast = rules.castTime;
  player.up = rules.effectTime;
  player.upX = player.x + player.face * rules.columnOffset;
  player.upY = player.y;
  player.lift = true;
  playNoise(0.3, 2200, 0.3);
  addWind(
    player.upX - rules.windHalfWidth,
    player.upX + rules.windHalfWidth,
    player.y - rules.windHeight,
    player.y + 4,
    0,
    rules.windAccelY,
    rules.windLife
  );
  for (let i = 0; i < 24; i++) {
    game.parts.push({
      x: player.upX + rand(-14, 14),
      y: player.upY - rand(0, 10),
      vx: rand(-8, 8),
      vy: -rand(80, 180),
      life: rand(0.18, 0.38),
      len: rand(4, 10),
      c: i % 3 ? '#bff8ec' : '#ffffff',
      tall: true,
    });
  }

  let hitSomething = false;
  for (const enemy of game.foes) {
    if (enemy.state === STATE.FLY || isOutOfPlay(enemy)) continue;
    const ahead = (enemy.x - player.x) * player.face;
    const outOfReach =
      ahead < -4 || ahead > rules.range || Math.abs(enemy.y - player.y) > BALANCE.gust.depth;
    if (outOfReach) continue;
    if (enemy.isGuarding()) {
      if (enemy.state !== STATE.DIVE) enemy.counterUpdraft();
      continue;
    }
    if (enemy.isBraced()) {
      enemy.shrugOff();
      continue;
    }
    const liftSpeed = isBrute(enemy) ? rules.liftSpeedBrute : rules.liftSpeed;
    launch(enemy, 0, 0, liftSpeed * Math.sqrt(tuning.force / tuning.mass));
    hurt(enemy, 0);
    hitSomething = true;
  }
  if (liftBarrelsAndArrows()) hitSomething = true;
  if (hitSomething) {
    game.stop = BALANCE.gust.hitStop;
    game.shake = BALANCE.gust.shake;
  }
}

function liftBarrelsAndArrows() {
  const rules = BALANCE.updraft;
  let any = false;
  for (const barrel of game.barrels) {
    if (!isInFront(barrel, -4, rules.range, BALANCE.gust.depth)) continue;
    barrel.reel = 0;
    barrel.vx = 0;
    barrel.vy = 0;
    barrel.vz = BALANCE.hazards.barrelLiftSpeed * Math.sqrt(tuning.force / barrelMass(barrel));
    barrel.hits.clear();
    any = true;
  }
  for (const arrow of game.arrows) {
    if (!isInFront(arrow, -6, rules.range, BALANCE.gust.depth)) continue;
    arrow.vz = 190;
    arrow.vx *= 0.4;
    any = true;
  }
  return any;
}
