/**
 * Moves enemies through their non-AI states: dropping in, flying through the
 * air, bouncing, lying down, getting up, being pulled, and being knocked out.
 * Enemies on their feet hand over to their own `think()`.
 *
 * This is also where flying enemies crash into each other.
 */
import { game, isTestMode } from '../core/GameState.js';
import { playNoise } from '../core/Audio.js';
import { rand, clamp } from '../core/MathUtil.js';
import { BALANCE, SCENE, tuning } from '../config/Balance.js';
import { STATE, STANDING_STATES, isBrute, isOutOfPlay } from '../entities/EnemyTypes.js';
import { dust } from './Effects.js';
import { hurt, launch, wallSlam, defeated } from './Combat.js';

/** Sliding speed below this counts as stopped. */
const SLIDE_STOP_SPEED = 5;
/** Sliding speed kept per second while an enemy slides after being shoved. */
const SLIDE_KEEP_PER_SECOND = 0.002;

/**
 * Advance one enemy by one frame.
 * @param {import('../entities/Enemy.js').Enemy} enemy
 * @param {number} dt seconds
 */
export function updateEnemy(enemy, dt) {
  enemy.flash -= dt;
  enemy.timer -= dt;
  enemy.wallCool -= dt;
  enemy.spikeCool -= dt;
  enemy.blastCool -= dt;
  if (enemy.slide) {
    enemy.x = clamp(enemy.x + enemy.slide * dt, SCENE.left, SCENE.right);
    enemy.slide *= Math.pow(SLIDE_KEEP_PER_SECOND, dt);
    if (Math.abs(enemy.slide) < SLIDE_STOP_SPEED) enemy.slide = 0;
  }
  if (enemy.state === STATE.FLY) game.stats.air += dt;

  if (enemy.state === STATE.DROP) {
    updateDropIn(enemy, dt);
  } else if (enemy.state === STATE.FLY && enemy.reel > 0) {
    updateReeledIn(enemy, dt);
  } else if (enemy.state === STATE.FLY) {
    updateFlight(enemy, dt);
  } else if (enemy.state === STATE.DOWN) {
    updateLyingDown(enemy, dt);
  } else if (enemy.state === STATE.GET_UP) {
    if (enemy.timer <= 0) enemy.state = STATE.IDLE;
  } else if (enemy.state === STATE.PULLED) {
    updatePulled(enemy, dt);
  } else if (STANDING_STATES.includes(enemy.state)) {
    enemy.think(dt);
  } else if (enemy.state === STATE.KO && enemy.timer <= 0) {
    replaceKnockedOutEnemy(enemy);
  }
}

/** A freshly spawned enemy falls in from above, then starts fighting. */
function updateDropIn(enemy, dt) {
  const player = game.player;
  enemy.z += enemy.vz * dt;
  enemy.vz -= BALANCE.physics.gravity * dt;
  enemy.face = player.x < enemy.x ? -1 : 1;
  if (enemy.z <= 0) {
    enemy.z = 0;
    enemy.vz = 0;
    enemy.state = STATE.IDLE;
    dust(enemy.x, enemy.y);
    playNoise(0.08, 300, 0.4);
  }
}

/** Pulled while airborne: glides to the player and hangs for the follow-up. */
function updateReeledIn(enemy, dt) {
  const rules = BALANCE.physics;
  const progress = Math.min(1, dt / enemy.reel);
  enemy.x += (enemy.tx - enemy.x) * progress;
  enemy.y += (enemy.ty - enemy.y) * progress;
  const hoverHeight = Math.max(rules.reelHeightMin, Math.min(enemy.z, rules.reelHeightMax));
  enemy.z += (hoverHeight - enemy.z) * progress;
  enemy.rot += dt * rules.reelSpin;
  enemy.reel -= dt;
  // A little hang time for the follow-up.
  if (enemy.reel <= 0) enemy.vz = rules.reelHangSpeed;
}

/** Ballistic flight, with lane limits, wall slams, crashes and landing. */
function updateFlight(enemy, dt) {
  const rules = BALANCE.physics;
  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  enemy.z += enemy.vz * dt;
  enemy.vz -= rules.gravity * dt;
  enemy.vx *= Math.pow(rules.airDragPerSecond, dt);
  enemy.rot += dt * (enemy.vx ? enemy.vx * 0.045 : rules.reelSpin);

  if (enemy.y < SCENE.top || enemy.y > SCENE.bottom) {
    enemy.y = clamp(enemy.y, SCENE.top, SCENE.bottom);
    enemy.vy *= -rules.laneBounceKeep;
  }
  if (enemy.x < SCENE.left || enemy.x > SCENE.right) {
    const speed = Math.abs(enemy.vx);
    enemy.x = clamp(enemy.x, SCENE.left, SCENE.right);
    enemy.vx *= -rules.wallBounceKeep;
    wallSlam(enemy, speed);
  }

  if (Math.abs(enemy.vx) > BALANCE.collision.crashMinSpeed) {
    for (const other of game.foes) {
      if (canBeCrashedInto(enemy, other)) crashInto(enemy, other);
    }
  }

  if (enemy.z <= 0) {
    enemy.z = 0;
    if (enemy.vz < -rules.bounceMinSpeed) {
      enemy.vz *= -rules.bounceVerticalKeep;
      enemy.vx *= Math.pow(rules.bounceHorizontalKeep, tuning.friction);
      dust(enemy.x, enemy.y);
      playNoise(0.08, 300, 0.4);
    } else {
      enemy.state = STATE.DOWN;
      enemy.timer = isBrute(enemy) ? rules.downTimeBrute : rules.downTime;
      enemy.vz = 0;
      dust(enemy.x, enemy.y);
    }
  }
}

/** Is `other` close enough, and in play, for the flying `enemy` to hit it? */
function canBeCrashedInto(enemy, other) {
  if (other === enemy || isOutOfPlay(other) || other.state === STATE.DIVE) return false;
  if (enemy.hits.has(other)) return false;
  const rules = BALANCE.collision;
  const reachX = isBrute(other) || isBrute(enemy) ? rules.crashReachXBrute : rules.crashReachX;
  return (
    Math.abs(other.x - enemy.x) < reachX &&
    Math.abs(other.y - enemy.y) < rules.crashReachY &&
    Math.abs(other.z - enemy.z) < rules.crashReachZ
  );
}

/** A flying enemy hits another enemy. What happens depends on who was hit. */
function crashInto(enemy, other) {
  const rules = BALANCE.collision;
  const speed = enemy.vx;

  if (other.isGuarding()) {
    // The monk's guard: the flyer bounces off and the monk blocks.
    enemy.hits.add(other);
    enemy.vx = -speed * rules.crashIntoMonkBounce;
    other.blockGust();
    hurt(enemy, 1, 'CRASH!');
    return;
  }

  other.src = enemy.src = 'crash';

  if (isBrute(other)) {
    // Thugs bounce off a planted brute.
    enemy.hits.add(other);
    enemy.vx = -speed * rules.crashIntoBruteBounce;
    hurt(other, 1, 'CRASH!');
    hurt(enemy, 1);
    if (other.hp <= 0) launch(other, speed * 0.25, 0, 90);
    return;
  }

  launch(other, speed * rules.crashVictimSpeedFactor, (other.y - enemy.y) * 4, 80);
  enemy.hits.add(other);
  other.hits.add(enemy);
  enemy.vx = speed * rules.crashSourceSpeedFactor;
  const crashDamage = isBrute(enemy) ? 2 : 1;
  game.stats.dealt += crashDamage + 1;
  hurt(other, crashDamage, 'CRASH!');
  hurt(enemy, 1);
}

/** Lying on the ground: slide to a stop, then get up or be knocked out. */
function updateLyingDown(enemy, dt) {
  const rules = BALANCE.physics;
  enemy.x = clamp(enemy.x + enemy.vx * dt, SCENE.left, SCENE.right);
  enemy.vx *= Math.pow(rules.downSlideKeepPerSecond, dt * tuning.friction);
  if (enemy.timer > 0) return;
  if (enemy.hp <= 0) {
    enemy.state = STATE.KO;
    enemy.timer = rules.koTime;
    game.kos++;
    defeated(enemy);
  } else {
    enemy.state = STATE.GET_UP;
    enemy.timer = rules.getUpTime;
    enemy.vx = 0;
  }
}

/** Dragged toward the player by Pull, then dazed on arrival. */
function updatePulled(enemy, dt) {
  const progress = Math.min(1, dt / Math.max(dt, enemy.timer + dt));
  enemy.x += (enemy.tx - enemy.x) * progress;
  enemy.y += (enemy.ty - enemy.y) * progress;
  enemy.z += (0 - enemy.z) * progress;
  if (enemy.timer <= 0) {
    enemy.z = 0;
    enemy.state = STATE.DAZED;
    enemy.timer = BALANCE.pull.arrivalDazeTime;
    dust(enemy.x, enemy.y);
  }
}

/** Test fights remove knocked-out enemies; the endless fight drops in a replacement. */
function replaceKnockedOutEnemy(enemy) {
  if (isTestMode()) {
    enemy.gone = true;
  } else {
    const x = rand(60, 260);
    const y = rand(SCENE.top + 4, SCENE.bottom - 4);
    enemy.respawn(x, y, BALANCE.physics.respawnDropHeight);
  }
}
