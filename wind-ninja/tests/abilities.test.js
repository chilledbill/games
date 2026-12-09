import test from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/GameState.js';
import { BALANCE, tuning } from '../src/config/Balance.js';
import { castGust, gustZone, GUST_ZONE } from '../src/abilities/Gust.js';
import { castUpdraft } from '../src/abilities/Updraft.js';
import { castPull } from '../src/abilities/Pull.js';
import { startDodge } from '../src/abilities/Dodge.js';
import { newBarrel, BARREL_TYPE_WOOD } from '../src/systems/Hazards.js';
import {
  ENEMY_TYPE_THUG_RED,
  ENEMY_TYPE_BRUTE,
  ENEMY_TYPE_MONK,
  STATE,
} from '../src/entities/EnemyTypes.js';
import { newGame, addEnemy, runSeconds } from './helpers.js';

test('gust zones follow the launch and shove range sliders', () => {
  newGame();
  assert.equal(gustZone(0), GUST_ZONE.LAUNCH);
  assert.equal(gustZone(tuning.gustClose), GUST_ZONE.LAUNCH);
  assert.equal(gustZone(tuning.gustClose + 1), GUST_ZONE.SHOVE);
  assert.equal(gustZone(tuning.gustMid), GUST_ZONE.SHOVE);
  assert.equal(gustZone(tuning.gustMid + 1), GUST_ZONE.STAGGER);
  // The slider can move the zones.
  tuning.gustClose = 80;
  assert.equal(gustZone(70), GUST_ZONE.LAUNCH);
});

test('gust launches a close enemy, shoves a middle one, staggers a far one', () => {
  newGame();
  const close = addEnemy(ENEMY_TYPE_THUG_RED, 100 + 20);
  castGust();
  assert.equal(close.state, STATE.FLY);
  assert.ok(close.vx > 0);

  newGame();
  const middle = addEnemy(ENEMY_TYPE_THUG_RED, 100 + 55);
  castGust();
  assert.equal(middle.state, STATE.DAZED);
  assert.ok(middle.slide > 100);

  newGame();
  const far = addEnemy(ENEMY_TYPE_THUG_RED, 100 + 80);
  castGust();
  assert.equal(far.state, STATE.DAZED);
  assert.ok(far.slide > 0 && far.slide < 100);
});

test('gust does not reach past its range or into another lane', () => {
  newGame();
  const tooFar = addEnemy(ENEMY_TYPE_THUG_RED, 100 + BALANCE.gust.range + 5);
  const otherLane = addEnemy(ENEMY_TYPE_THUG_RED, 130, 145 + BALANCE.gust.depth + 5);
  castGust();
  assert.equal(tooFar.state, STATE.IDLE);
  assert.equal(otherLane.state, STATE.IDLE);
});

test('a thug committed to a swing is braced and ignores wind', () => {
  newGame();
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 120);
  thug.state = STATE.WINDUP;
  castGust();
  assert.equal(thug.state, STATE.WINDUP);
  assert.ok(thug.flash > 0);
});

test('the monk blocks gust, counters pull, and dives off an updraft', () => {
  newGame();
  const monk = addEnemy(ENEMY_TYPE_MONK, 125);
  castGust();
  assert.equal(monk.state, STATE.IDLE);
  assert.ok(monk.spin > 0);

  newGame();
  const puller = addEnemy(ENEMY_TYPE_MONK, 150);
  castPull();
  assert.equal(puller.state, STATE.WINDUP);
  assert.equal(puller.quick, true);

  newGame();
  const diver = addEnemy(ENEMY_TYPE_MONK, 120);
  castUpdraft();
  assert.equal(diver.state, STATE.DIVE);
});

test('a brute is too heavy to launch: gust only skids him', () => {
  newGame();
  const brute = addEnemy(ENEMY_TYPE_BRUTE, 120);
  const startX = brute.x;
  castGust();
  assert.notEqual(brute.state, STATE.FLY);
  assert.ok(brute.x > startX && brute.x - startX <= BALANCE.gust.bruteStepLaunch);
});

test('updraft lifts an enemy straight up', () => {
  newGame();
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 100 + 30);
  castUpdraft();
  assert.equal(thug.state, STATE.FLY);
  assert.equal(thug.vx, 0);
  assert.ok(thug.vz > 100);
});

test('pull drags an enemy to just in front of the player', () => {
  newGame();
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 100 + 90);
  castPull();
  assert.equal(thug.state, STATE.PULLED);
  assert.equal(thug.tx, 100 + BALANCE.pull.landingGap);
  runSeconds(BALANCE.pull.dragTime + 0.1);
  assert.equal(thug.state, STATE.DAZED);
});

test('each move has a cooldown', () => {
  newGame();
  castGust();
  const uses = game.stats.uses.gust;
  castGust();
  assert.equal(game.stats.uses.gust, uses, 'second gust is ignored while cooling down');
  runSeconds(BALANCE.gust.cooldown + 0.05);
  castGust();
  assert.equal(game.stats.uses.gust, uses + 1);
});

test('a hurt or defeated player cannot cast', () => {
  newGame();
  game.player.hurt = 0.2;
  castGust();
  assert.equal(game.stats.uses.gust, 0);
  game.player.hurt = 0;
  game.player.hp = 0;
  castPull();
  assert.equal(game.stats.uses.pull, 0);
});

test('dodge makes the player briefly invulnerable, and is off in the lab', () => {
  newGame();
  startDodge();
  assert.ok(game.player.dodge > 0);
  assert.ok(game.player.safe > 0);

  newGame('lab');
  startDodge();
  assert.ok(game.player.dodge <= 0);
  assert.equal(game.stats.uses.dodge, 0);
});

test('gust pushes a barrel along the floor and returns an arrow', () => {
  newGame();
  const barrel = newBarrel(BARREL_TYPE_WOOD, 100 + 25, 145);
  game.barrels.push(barrel);
  game.arrows.push({ x: 100 + 50, y: 145, z: 13, vx: -155, vz: 0, mine: false, dead: false });
  castGust();
  assert.ok(barrel.vx > 0);
  assert.equal(game.arrows[0].mine, true);
  assert.ok(game.arrows[0].vx > 0);
});
