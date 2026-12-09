/**
 * Damage rules: launching and hurting enemies, hurting the player, and the
 * single collision-damage rule shared by wall slams, crashes and barrels.
 */
import { game, isTestMode } from '../core/GameState.js';
import { playNoise } from '../core/Audio.js';
import { rand, clamp } from '../core/MathUtil.js';
import { BALANCE, SCENE, tuning } from '../config/Balance.js';
import { STATE } from '../entities/EnemyTypes.js';
import { dust } from './Effects.js';

const COMBO_WINDOW = 1.6;
/** Damage sources that count as an "environmental kill" on the results screen. */
const ENVIRONMENT_SOURCES = ['wall', 'spikes', 'blast', 'barrel'];

/**
 * Throw an enemy into the air.
 * @param {number} vx sideways speed in px/s (the sign sets the direction)
 * @param {number} vy depth speed in px/s
 * @param {number} vz upward speed in px/s
 */
export function launch(enemy, vx, vy, vz) {
  enemy.reel = 0;
  enemy.press = false;
  enemy.slide = 0;
  if (enemy.state !== STATE.FLY) enemy.rot = 0;
  enemy.state = STATE.FLY;
  enemy.vx = vx;
  enemy.vy = vy;
  enemy.vz = vz;
  if (vx) enemy.face = vx > 0 ? -1 : 1;
  enemy.hits.clear();
}

/**
 * Remove health and, when `label` is given, count it as a chain hit with
 * labelled feedback (floating word, sparks, shake, hit-stop).
 */
export function hurt(enemy, damage, label) {
  enemy.flash = 0.1;
  enemy.hp -= damage;
  if (!label) return;
  game.chain++;
  game.chainTime = COMBO_WINDOW;
  game.bestChain = Math.max(game.bestChain, game.chain);
  game.texts.push({ x: enemy.x, y: enemy.y - enemy.z - 24, s: label, life: 0.7 });
  for (let i = 0; i < 10; i++) {
    game.parts.push({
      x: enemy.x,
      y: enemy.y - enemy.z - 10,
      vx: rand(-90, 90),
      vy: rand(-90, 60),
      life: rand(0.1, 0.3),
      len: 2,
      c: i % 2 ? '#ffd27a' : '#fff',
    });
  }
  playNoise(0.14, 500, 0.8);
  game.shake = 4;
  game.stop = 0.07;
}

/**
 * Deal environmental or collision damage to an enemy, with a floating number.
 * @param {string} source what did it: 'wall', 'spikes', 'blast', 'barrel', 'arrow', 'crash'
 * @param {string|null} label chain-hit label such as 'WALL SLAM', or null for none
 */
export function damage(enemy, amount, source, label) {
  if (enemy.state === STATE.KO || enemy.state === STATE.DROP || amount <= 0) return;
  enemy.src = source;
  game.stats.dealt += Math.max(0, Math.min(amount, enemy.hp));
  hurt(enemy, amount, label);
  game.texts.push({
    x: enemy.x,
    y: enemy.y - enemy.z - 34,
    s: '-' + amount,
    life: 0.7,
    c: '#ffffff',
  });
  const stillStanding = enemy.state !== STATE.FLY && enemy.state !== STATE.DOWN;
  if (enemy.hp <= 0 && stillStanding) launch(enemy, 0, 0, 80);
}

/** Record how an enemy went down, for the test-fight results. */
export function defeated(enemy) {
  const source = enemy.src || 'other';
  game.stats.defeats[source] = (game.stats.defeats[source] || 0) + 1;
  let message = 'DOWN';
  if (ENVIRONMENT_SOURCES.includes(source)) message = 'ENVIRONMENTAL KILL';
  else if (source === 'crash') message = 'COLLATERAL DAMAGE';
  if (isTestMode()) {
    game.texts.push({ x: enemy.x, y: enemy.y - 18, s: message, life: 1.1, c: '#8dff7a' });
  }
}

/**
 * One rule for every collision: nothing below the minimum speed, then more
 * damage for more speed and more weight.
 * @param {number} speed px/s at impact
 * @param {number} mass relative weight (1 = a normal thug)
 * @returns {number} whole points of damage, 0 if the hit was too soft
 */
export function impactDamage(speed, mass) {
  if (speed < tuning.minSpeed || tuning.wallDmg <= 0) return 0;
  const speedFactor = 0.6 + (speed - tuning.minSpeed) / 150;
  return Math.max(1, Math.round(tuning.wallDmg * speedFactor * Math.sqrt(mass)));
}

/** An enemy flew into the side wall. */
export function wallSlam(enemy, speed) {
  const amount = impactDamage(speed, enemy.mass);
  if (!amount || enemy.wallCool > 0) return;
  enemy.wallCool = BALANCE.collision.wallSlamCooldown;
  enemy.vz = Math.max(enemy.vz, 60);
  game.stats.wallHits++;
  const wallX = enemy.x < SCENE.width / 2 ? SCENE.left - 4 : SCENE.right + 4;
  const sparksFlyRight = wallX < SCENE.width / 2;
  for (let i = 0; i < 14; i++) {
    game.parts.push({
      x: wallX,
      y: enemy.y - enemy.z - rand(0, 22),
      vx: (sparksFlyRight ? 1 : -1) * rand(20, 130),
      vy: rand(-60, 50),
      life: rand(0.12, 0.35),
      len: rand(2, 5),
      c: i % 2 ? '#a29cb0' : '#ffffff',
    });
  }
  dust(enemy.x, enemy.y);
  damage(enemy, amount, 'wall', 'WALL SLAM');
  game.shake = 3 + amount;
  game.stop = 0.05 + amount * 0.015;
  playNoise(0.2, 220, 1);
}

/**
 * The player takes a hit.
 * @param {number} direction which way the player is knocked (-1 left, 1 right)
 * @param {number} amount damage points
 * @param {string} source for the stats: 'melee', 'spikes', 'blast', 'arrow'
 * @returns {boolean} false if the hit was ignored (invulnerable or already down)
 */
export function hitPlayer(direction, amount = 1, source = 'melee') {
  const player = game.player;
  const rules = BALANCE.player;
  if (player.safe > 0 || player.hp <= 0) return false;
  game.stats.taken[source] = (game.stats.taken[source] || 0) + Math.min(amount, player.hp);
  // Knocked back, possibly into something.
  player.slide = direction * rules.hitSlidePerDamage * amount;
  player.dodge = 0;
  game.texts.push({ x: player.x, y: player.y - 32, s: '-' + amount, life: 0.7, c: '#ff8a94' });
  player.hp = Math.max(0, player.hp - amount);
  player.hurt = rules.hurtStun;
  player.safe = rules.invulnerableAfterHit;
  player.cast = 0;
  player.up = 0;
  player.x = clamp(player.x + direction * rules.hitShove, SCENE.left + 4, SCENE.right - 4);
  game.chain = 0;
  game.chainTime = 0;
  game.stop = 0.09;
  game.shake = 4;
  playNoise(0.16, 350, 0.9);
  for (let i = 0; i < 10; i++) {
    game.parts.push({
      x: player.x,
      y: player.y - 12,
      vx: rand(-90, 90),
      vy: rand(-70, 50),
      life: rand(0.1, 0.3),
      len: 2,
      c: i % 2 ? '#ff5d6c' : '#fff',
    });
  }
  return true;
}
