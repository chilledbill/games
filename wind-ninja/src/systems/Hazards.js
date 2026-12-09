/**
 * Stage hazards: explosive and wooden barrels, arrows, and the per-frame
 * update that ties spikes, barrels and arrows together.
 *
 * Wind moves reach barrels and arrows through the ability files
 * (abilities/Gust.js and friends), so this file never imports an ability.
 */
import { game, isTestMode } from '../core/GameState.js';
import { playNoise } from '../core/Audio.js';
import { rand, clamp } from '../core/MathUtil.js';
import { BALANCE, SCENE, tuning } from '../config/Balance.js';
import { STATE, isBrute, isOutOfPlay } from '../entities/EnemyTypes.js';
import { addWind } from './Wind.js';
import { launch, damage, hitPlayer, impactDamage } from './Combat.js';
import { dust, spark } from './Effects.js';
import { updateSpikes, patchAt, SPIKE_PHASE } from './Spikes.js';

export const BARREL_TYPE_TNT = 'tnt';
export const BARREL_TYPE_WOOD = 'wood';

/** How far a barrel's feet must be above a target for the target to be hit by it (px). */
const BARREL_BODY_HEIGHT = 16;
/** Fuse lengths in seconds. A knocked TNT barrel lights almost at once; a chained one a bit later. */
const FUSE_WHEN_KNOCKED = 0.04;
const FUSE_WHEN_CHAINED = 0.22;
/** How many hits a wooden barrel survives. */
const WOOD_BARREL_DURABILITY = 2;

/** Create a barrel at rest. @param {string} type BARREL_TYPE_TNT or BARREL_TYPE_WOOD */
export function newBarrel(type, x, y) {
  return {
    type,
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    /** Things this barrel already hit during this flight. */
    hits: new Set(),
    /** Time left being reeled in by Pull, and where to. */
    reel: 0,
    tx: 0,
    ty: 0,
    /** Seconds until a lit TNT barrel explodes (0 = not lit). */
    fuse: 0,
    /** Set when another explosion lit this barrel, for the stats. */
    chained: false,
    /** Hits left before a wooden barrel breaks. */
    dur: WOOD_BARREL_DURABILITY,
    wallCool: 0,
    dead: false,
  };
}

/** How heavy a barrel is for wind, from the Barrel mass slider. Wooden ones are lighter. */
export function barrelMass(barrel) {
  return barrel.type === BARREL_TYPE_TNT ? tuning.barMass : tuning.barMass * 0.85;
}

/** A barrel took a knock: TNT lights its fuse, wood loses durability and eventually breaks. */
export function knockBarrel(barrel) {
  if (barrel.type === BARREL_TYPE_TNT) {
    if (!barrel.fuse) barrel.fuse = FUSE_WHEN_KNOCKED;
    return;
  }
  barrel.dur -= 1;
  if (barrel.dur > 0) {
    playNoise(0.1, 700, 0.5);
    return;
  }
  barrel.dead = true;
  playNoise(0.25, 900, 0.8);
  dust(barrel.x, barrel.y);
  for (let i = 0; i < 14; i++) {
    game.parts.push({
      x: barrel.x,
      y: barrel.y - barrel.z - 7,
      vx: rand(-100, 100),
      vy: rand(-110, 40),
      life: rand(0.2, 0.5),
      len: rand(2, 4),
      c: i % 2 ? '#a9713f' : '#6b4a2b',
    });
  }
}

/** A TNT barrel blows up: damages and launches everything in the blast radius and can chain. */
function explode(barrel) {
  barrel.dead = true;
  const radius = tuning.blastR;
  const centerY = barrel.y - barrel.z - 7;
  game.stats.explosions++;
  if (barrel.chained) {
    game.stats.chains++;
    game.texts.push({ x: barrel.x, y: centerY - 26, s: 'CHAIN REACTION', life: 1, c: '#ff8c42' });
  }
  game.rings.push({ x: barrel.x, y: barrel.y, R: radius, life: 0.45 });
  game.scorch.push({ x: barrel.x, y: barrel.y });
  const sparkColors = ['#ffffff', '#ffd27a', '#ff8c42', '#e8543f', '#6b6478'];
  for (let i = 0; i < 46; i++) {
    const angle = rand(0, 6.28);
    const speed = rand(40, 230);
    game.parts.push({
      x: barrel.x,
      y: centerY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed * 0.6,
      life: rand(0.15, 0.5),
      len: rand(2, 5),
      c: sparkColors[i % 5],
    });
  }
  addWind(barrel.x - radius * 1.4, barrel.x, barrel.y - 60, barrel.y + 20, -2600, -500, 0.25);
  addWind(barrel.x, barrel.x + radius * 1.4, barrel.y - 60, barrel.y + 20, 2600, -500, 0.25);

  // Depth counts extra, so the blast is wider than it is deep.
  const distanceTo = (other) => Math.hypot(other.x - barrel.x, (other.y - barrel.y) * 1.8);
  for (const enemy of game.foes) {
    const distance = distanceTo(enemy);
    // Knocked-out and dropping-in enemies are untouched by blasts.
    if (enemy.state === STATE.KO || enemy.state === STATE.DROP) continue;
    if (distance > radius || Math.abs(enemy.z - barrel.z) > radius) continue;
    const closeness = 1 - (distance / radius) * 0.5;
    const direction = Math.sign(enemy.x - barrel.x) || 1;
    const heavy = (isBrute(enemy) ? 1.8 : 1) * tuning.mass;
    launch(
      enemy,
      (direction * 220 * tuning.blastPush * closeness) / heavy,
      (enemy.y - barrel.y) * 1.5,
      (130 * tuning.blastPush * closeness) / Math.sqrt(heavy)
    );
    if (enemy.blastCool > 0) continue;
    enemy.blastCool = BALANCE.hazards.blastCooldown;
    damage(enemy, Math.max(1, Math.round(tuning.blastDmg * closeness)), 'blast', null);
  }
  const player = game.player;
  if (distanceTo(player) <= radius && barrel.z < radius) {
    const direction = Math.sign(player.x - barrel.x) || -player.face;
    hitPlayer(direction, Math.max(1, Math.round(tuning.blastDmg)), 'blast');
  }
  for (const other of game.barrels) {
    if (other.dead || other.fuse || distanceTo(other) > radius * 1.1) continue;
    if (other.type === BARREL_TYPE_TNT) {
      other.fuse = FUSE_WHEN_CHAINED;
      other.chained = true;
    } else {
      other.vx = (Math.sign(other.x - barrel.x) || 1) * 200;
      other.vz = 90;
      other.hits.clear();
      knockBarrel(other);
    }
  }
  game.shake = 9;
  game.stop = 0.11;
  playNoise(0.55, 260, 1);
  playNoise(0.2, 1800, 0.6);
}

function updateBarrel(barrel, dt) {
  const gravity = BALANCE.physics.gravity;
  barrel.wallCool -= dt;
  if (barrel.fuse > 0) {
    barrel.fuse -= dt;
    if (barrel.fuse <= 0) {
      explode(barrel);
      return;
    }
  }
  if (barrel.reel > 0) {
    // Being pulled toward the player.
    const progress = Math.min(1, dt / barrel.reel);
    barrel.x += (barrel.tx - barrel.x) * progress;
    barrel.y += (barrel.ty - barrel.y) * progress;
    barrel.z += (0 - barrel.z) * progress;
    barrel.reel -= dt;
    return;
  }
  barrel.x += barrel.vx * dt;
  barrel.y = clamp(barrel.y + barrel.vy * dt, SCENE.top, SCENE.bottom);
  barrel.z += barrel.vz * dt;
  if (barrel.z > 0 || barrel.vz > 0) {
    barrel.vz -= gravity * dt;
    barrel.vx *= Math.pow(BALANCE.physics.airDragPerSecond, dt);
  } else {
    barrel.vx *= Math.pow(0.05, dt * tuning.friction);
    barrel.vy *= Math.pow(0.02, dt);
  }
  if (barrel.x < SCENE.left + 5 || barrel.x > SCENE.right - 5) {
    const speed = Math.abs(barrel.vx);
    barrel.x = clamp(barrel.x, SCENE.left + 5, SCENE.right - 5);
    barrel.vx *= -0.45;
    if (speed >= tuning.minSpeed && barrel.wallCool <= 0) {
      barrel.wallCool = BALANCE.hazards.barrelWallCooldown;
      game.stats.wallHits++;
      dust(barrel.x, barrel.y);
      knockBarrel(barrel);
    }
  }
  if (barrel.z <= 0 && barrel.vz < 0) {
    barrel.z = 0;
    const hardLanding = Math.hypot(barrel.vx, barrel.vz) >= tuning.minSpeed * 2.2;
    barrel.vz = barrel.vz < -70 ? -barrel.vz * 0.3 : 0;
    dust(barrel.x, barrel.y);
    if (hardLanding) knockBarrel(barrel);
  }
  const speed = Math.hypot(barrel.vx, barrel.z > 0 ? barrel.vz : 0);
  if (speed >= tuning.minSpeed) knockIntoOtherBarrels(barrel);
  hitEnemiesWithBarrel(barrel, speed);
}

/** A moving barrel crashes into other barrels. */
function knockIntoOtherBarrels(barrel) {
  for (const other of game.barrels) {
    const skip =
      other === barrel ||
      other.dead ||
      barrel.hits.has(other) ||
      Math.abs(other.x - barrel.x) > 11 ||
      Math.abs(other.y - barrel.y) > 10 ||
      Math.abs(other.z - barrel.z) > BARREL_BODY_HEIGHT;
    if (skip) continue;
    barrel.hits.add(other);
    other.hits.add(barrel);
    other.vx = barrel.vx * 0.7;
    other.vz = 60;
    barrel.vx *= 0.3;
    if (barrel.type === BARREL_TYPE_TNT && other.type === BARREL_TYPE_TNT) {
      other.chained = true;
      if (!other.fuse) other.fuse = FUSE_WHEN_CHAINED;
    } else {
      knockBarrel(other);
    }
    knockBarrel(barrel);
  }
}

/** A moving barrel hits enemies, or an enemy is thrown into a barrel. */
function hitEnemiesWithBarrel(barrel, speed) {
  for (const enemy of game.foes) {
    if (isOutOfPlay(enemy)) continue;
    if (
      Math.abs(enemy.x - barrel.x) > 13 ||
      Math.abs(enemy.y - barrel.y) > 11 ||
      Math.abs(enemy.z - barrel.z) > 30
    ) {
      continue;
    }
    if (speed >= tuning.minSpeed && !barrel.hits.has(enemy)) {
      // A thrown barrel hits an enemy.
      barrel.hits.add(enemy);
      const amount = impactDamage(speed, barrelMass(barrel)) || 1;
      const barrelSpeed = barrel.vx;
      launch(enemy, (barrelSpeed * 0.6) / (isBrute(enemy) ? 2.5 : 1), 0, isBrute(enemy) ? 60 : 90);
      if (barrel.type !== BARREL_TYPE_TNT) damage(enemy, amount, 'barrel', 'BARREL HIT');
      barrel.vx *= 0.25;
      knockBarrel(barrel);
    } else if (
      enemy.state === STATE.FLY &&
      Math.abs(enemy.vx) >= tuning.minSpeed &&
      !barrel.hits.has(enemy)
    ) {
      // An enemy is thrown into the barrel.
      barrel.hits.add(enemy);
      barrel.vx = enemy.vx * 0.6;
      barrel.vz = 60;
      enemy.vx *= 0.4;
      if (barrel.type !== BARREL_TYPE_TNT) damage(enemy, 1, 'barrel', 'BARREL HIT');
      knockBarrel(barrel);
    }
  }
}

/** Fly arrows, stop them on barrels, and hurt whoever they reach. */
function updateArrows(dt) {
  const player = game.player;
  for (const arrow of game.arrows) {
    arrow.x += arrow.vx * dt;
    arrow.z += arrow.vz * dt;
    if (arrow.vz) arrow.vz -= 260 * dt;
    if (arrow.x < SCENE.left - 4 || arrow.x > SCENE.right + 4 || arrow.z <= 0) arrow.dead = true;
    if (arrow.dead) continue;
    const barrel = game.barrels.find(
      (b) =>
        !b.dead &&
        Math.abs(b.x - arrow.x) < 6 &&
        Math.abs(b.y - arrow.y) < 8 &&
        arrow.z - b.z < 16 &&
        arrow.z >= b.z
    );
    if (barrel) {
      arrow.dead = true;
      spark(arrow.x, arrow.y - arrow.z);
      playNoise(0.06, 1500, 0.3);
      continue;
    }
    if (arrow.mine) {
      // A returned arrow hurts enemies.
      const enemy = game.foes.find(
        (f) =>
          !isOutOfPlay(f) &&
          Math.abs(f.x - arrow.x) < 8 &&
          Math.abs(f.y - arrow.y) < 9 &&
          arrow.z - f.z < 26 &&
          arrow.z >= f.z - 4
      );
      if (enemy) {
        arrow.dead = true;
        launch(enemy, Math.sign(arrow.vx) * (isBrute(enemy) ? 30 : 90), 0, 70);
        damage(enemy, BALANCE.hazards.arrowDamageToEnemy, 'arrow', 'ARROW');
      }
    } else if (
      Math.abs(player.x - arrow.x) < 6 &&
      Math.abs(player.y - arrow.y) < 8 &&
      arrow.z < 22 &&
      player.dodge <= 0
    ) {
      if (hitPlayer(Math.sign(arrow.vx), 1, 'arrow')) arrow.dead = true;
    }
  }
  game.arrows = game.arrows.filter((arrow) => !arrow.dead);
}

/** Hurt fighters standing on rising spikes. */
function applySpikeDamage() {
  const player = game.player;
  const spikeRules = BALANCE.hazards;
  for (const enemy of game.foes) {
    if (enemy.state === STATE.KO || enemy.state === STATE.DROP) continue;
    if (enemy.z >= spikeRules.spikeHeightLimit || enemy.spikeCool > 0) continue;
    const patch = patchAt(enemy.x, enemy.y, 0, (p) => p.phase === SPIKE_PHASE.UP);
    if (!patch) continue;
    enemy.spikeCool = tuning.spikeGap;
    game.stats.spikeHits++;
    const awayFromPatch = Math.sign(enemy.x - (patch.x0 + patch.x1) / 2) || 1;
    const amount = Math.round(tuning.spikeDmg);
    spark(enemy.x, enemy.y - 4);
    playNoise(0.12, 2800, 0.5);
    if (isBrute(enemy) && enemy.state !== STATE.FLY) {
      enemy.state = STATE.DAZED;
      enemy.timer = 0.45;
    } else {
      // Bounces off and clear of the spikes.
      launch(enemy, awayFromPatch * 75, 0, 105);
    }
    damage(enemy, amount, 'spikes', 'SPIKE IMPACT');
  }
  if (player.hp > 0 && player.spikeCool <= 0 && player.dodge <= 0) {
    const patch = patchAt(player.x, player.y, 0, (p) => p.phase === SPIKE_PHASE.UP);
    if (patch && tuning.spikeDmg > 0) {
      player.spikeCool = Math.max(0.6, tuning.spikeGap);
      player.safe = 0;
      spark(player.x, player.y - 4);
      const direction = Math.sign(player.x - (patch.x0 + patch.x1) / 2) || -player.face;
      hitPlayer(direction, Math.round(tuning.spikeDmg), 'spikes');
    }
  }
}

/** Per-frame update for spikes, barrels, arrows, shockwaves, and test-fight bookkeeping. */
export function updateHazards(dt) {
  const player = game.player;
  updateSpikes(dt);
  for (const barrel of game.barrels) {
    if (!barrel.dead) updateBarrel(barrel, dt);
  }
  game.barrels = game.barrels.filter((barrel) => !barrel.dead);
  updateArrows(dt);
  applySpikeDamage();
  for (const ring of game.rings) {
    ring.life -= dt;
  }
  game.rings = game.rings.filter((ring) => ring.life > 0);
  if (isTestMode()) {
    game.foes = game.foes.filter((enemy) => !enemy.gone);
    if (!game.foes.length && !game.done) game.done = true;
    if (!game.done && player.hp > 0) game.stats.time += dt;
  }
}
