/**
 * Gust: a blast of wind straight ahead. Its effect depends on distance:
 *   close  -> LAUNCH: thrown through the air (can slam walls, crash into others)
 *   middle -> SHOVE:  pushed back and dazed
 *   far    -> STAGGER: barely moved
 * Barrels are pushed the same way, and enemy arrows are sent back.
 * The zone sizes are the "Launch range" and "Shove range" sliders.
 */
import { game } from '../core/GameState.js';
import { playNoise } from '../core/Audio.js';
import { rand, clamp } from '../core/MathUtil.js';
import { BALANCE, SCENE, tuning } from '../config/Balance.js';
import { STATE, isBrute, isOutOfPlay } from '../entities/EnemyTypes.js';
import { addWind } from '../systems/Wind.js';
import { launch, hurt } from '../systems/Combat.js';
import { dust, spark } from '../systems/Effects.js';
import { barrelMass } from '../systems/Hazards.js';
import { isInFront } from './Targeting.js';

export const GUST_ZONE = { LAUNCH: 'launch', SHOVE: 'shove', STAGGER: 'stagger' };

/** Which zone a target at `distance` pixels in front of the player is in. */
export function gustZone(distance) {
  if (distance <= tuning.gustClose) return GUST_ZONE.LAUNCH;
  if (distance <= Math.max(tuning.gustClose, tuning.gustMid)) return GUST_ZONE.SHOVE;
  return GUST_ZONE.STAGGER;
}

/** Pushed back or staggered, but still on their feet. */
function flinch(enemy, slideSpeed, dazeTime) {
  const player = game.player;
  enemy.state = STATE.DAZED;
  enemy.timer = dazeTime;
  enemy.slide = player.face * slideSpeed;
  enemy.face = -player.face;
  enemy.reel = 0;
  enemy.rot = 0;
  enemy.z = 0;
  enemy.flash = 0.08;
  enemy.walking = false;
  dust(enemy.x, enemy.y);
}

export function castGust() {
  const player = game.player;
  const rules = BALANCE.gust;
  if (player.cool > 0 || !player.canAct) return;
  game.stats.uses.gust++;
  player.cool = rules.cooldown;
  player.cast = rules.castTime;
  player.lift = false;
  player.pullCast = false;
  playNoise(0.35, 1400, 0.35);

  const edgeA = player.x;
  const edgeB = player.x + player.face * (rules.range + rules.windExtraLength);
  addWind(
    Math.min(edgeA, edgeB),
    Math.max(edgeA, edgeB),
    player.y - 45,
    player.y + rules.depth,
    player.face * rules.windAccelX,
    rules.windAccelY,
    rules.windLife
  );
  spawnGustStreaks();

  let hitSomething = false;
  for (const enemy of game.foes) {
    const distance = (enemy.x - player.x) * player.face;
    const outOfReach =
      distance < -2 || distance > rules.range || Math.abs(enemy.y - player.y) > rules.depth;
    if (outOfReach || isOutOfPlay(enemy)) continue;
    if (enemy.isGuarding()) {
      if (enemy.state !== STATE.DIVE) enemy.blockGust();
      continue;
    }
    if (enemy.isBraced()) {
      enemy.shrugOff();
      continue;
    }
    if (applyGustToEnemy(enemy, distance)) hitSomething = true;
  }
  if (pushBarrelsAndArrows()) hitSomething = true;
  if (hitSomething) {
    game.stop = rules.hitStop;
    game.shake = rules.shake;
  }
}

/** The white wind streaks that fly out of the player's hand. */
function spawnGustStreaks() {
  const player = game.player;
  for (let i = 0; i < 26; i++) {
    game.parts.push({
      x: player.x + player.face * rand(6, 20),
      y: player.y - rand(2, 22),
      vx: player.face * rand(150, 300),
      vy: rand(-18, 18),
      life: rand(0.15, 0.34),
      len: rand(4, 12),
      c: i % 3 ? '#bff8ec' : '#ffffff',
    });
  }
}

/** Gust one enemy that is in reach. Always counts as a hit. */
function applyGustToEnemy(enemy, distance) {
  const player = game.player;
  const rules = BALANCE.gust;
  const zone = gustZone(distance);
  const forceOverMass = tuning.force / tuning.mass;

  if (isBrute(enemy) && enemy.state !== STATE.FLY) {
    // A brute is too heavy to launch: he only skids a few pixels.
    const step = {
      [GUST_ZONE.LAUNCH]: rules.bruteStepLaunch,
      [GUST_ZONE.SHOVE]: rules.bruteStepShove,
      [GUST_ZONE.STAGGER]: 0,
    }[zone];
    enemy.x = clamp(enemy.x + player.face * step, SCENE.left, SCENE.right);
    enemy.flash = 0.08;
    dust(enemy.x, enemy.y);
    game.texts.push({ x: enemy.x, y: enemy.y - 34, s: 'HEAVY', life: 0.6 });
    return true;
  }

  const bruteFactor = isBrute(enemy) ? rules.bruteLaunchFactor : 1;
  if (zone === GUST_ZONE.LAUNCH) {
    const lift = enemy.z > 8 ? rules.launchLiftIfAirborne : rules.launchLift;
    launch(
      enemy,
      player.face * rules.launchSpeed * forceOverMass * bruteFactor,
      (enemy.y - player.y) * 2,
      lift
    );
    for (let i = 0; i < 8; i++) {
      game.parts.push({
        x: enemy.x,
        y: enemy.y - enemy.z - rand(4, 20),
        vx: player.face * rand(120, 260),
        vy: rand(-50, 40),
        life: rand(0.12, 0.3),
        len: rand(4, 9),
        c: '#ffffff',
      });
    }
  } else if (enemy.state === STATE.FLY) {
    // Already airborne: only nudged along, not relaunched.
    const nudge = zone === GUST_ZONE.SHOVE ? rules.airNudgeShove : rules.airNudgeStagger;
    enemy.vx += player.face * nudge * forceOverMass * bruteFactor;
    enemy.flash = 0.08;
  } else if (zone === GUST_ZONE.SHOVE) {
    flinch(enemy, rules.shoveSlide * forceOverMass * bruteFactor, rules.shoveDazeTime);
  } else {
    flinch(enemy, rules.staggerSlide * forceOverMass * bruteFactor, rules.staggerDazeTime);
  }
  hurt(enemy, 0);
  return true;
}

/** Gust pushes barrels along the floor and sends enemy arrows back. */
function pushBarrelsAndArrows() {
  const player = game.player;
  const rules = BALANCE.gust;
  const hazards = BALANCE.hazards;
  let any = false;
  for (const barrel of game.barrels) {
    if (!isInFront(barrel, -2, rules.range, rules.depth)) continue;
    const zone = gustZone((barrel.x - player.x) * player.face);
    const speed = hazards.barrelGustSpeed[zone];
    barrel.reel = 0;
    barrel.vx = (player.face * speed * tuning.force) / barrelMass(barrel);
    barrel.vy = (barrel.y - player.y) * (zone === GUST_ZONE.LAUNCH ? 1.5 : 0.4);
    barrel.vz = barrel.z > 8 ? 20 : hazards.barrelGustLift[zone];
    barrel.hits.clear();
    any = true;
    dust(barrel.x, barrel.y);
  }
  for (const arrow of game.arrows) {
    if (!isInFront(arrow, -6, rules.range, rules.depth)) continue;
    arrow.vx = player.face * hazards.arrowSpeedReturned * tuning.force;
    arrow.vz = 0;
    arrow.mine = true;
    any = true;
    spark(arrow.x, arrow.y - arrow.z);
    game.texts.push({ x: arrow.x, y: arrow.y - 24, s: 'RETURNED', life: 0.6, c: '#9ff3e0' });
  }
  return any;
}
