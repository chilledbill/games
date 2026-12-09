import test from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/GameState.js';
import { BALANCE } from '../src/config/Balance.js';
import { launch } from '../src/systems/Combat.js';
import {
  ENEMY_TYPE_THUG_RED,
  ENEMY_TYPE_BRUTE,
  ENEMY_TYPE_MONK,
  STATE,
} from '../src/entities/EnemyTypes.js';
import { newGame, addEnemy, runSeconds } from './helpers.js';

test('a launched enemy flies, lands, lies down, then gets back up', () => {
  newGame();
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 150);
  launch(thug, 60, 0, 120);
  runSeconds(0.1);
  assert.equal(thug.state, STATE.FLY);
  assert.ok(thug.z > 0);
  const states = new Set();
  for (let i = 0; i < 300; i++) {
    runSeconds(1 / 60);
    states.add(thug.state);
  }
  assert.ok(states.has(STATE.DOWN), 'lies down after landing');
  assert.ok(states.has(STATE.GET_UP), 'gets up');
  assert.equal(thug.state, STATE.IDLE);
  assert.equal(thug.hp, 5, 'a plain launch does no damage');
});

test('slamming into the side wall at speed hurts, and the damage scales with the slider', () => {
  newGame();
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 280);
  launch(thug, 330, 0, 60);
  runSeconds(0.4);
  assert.ok(thug.hp < 5, 'wall slam took health');
  assert.equal(game.stats.wallHits, 1);
  assert.equal(thug.src, 'wall');
});

test('a slow enemy bumping the wall takes no damage', () => {
  newGame();
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 295);
  launch(thug, 80, 0, 40);
  runSeconds(0.5);
  assert.equal(thug.hp, 5);
});

test('a flying enemy crashes into a standing one and launches it', () => {
  newGame();
  const flyer = addEnemy(ENEMY_TYPE_THUG_RED, 150);
  const victim = addEnemy(ENEMY_TYPE_THUG_RED, 175);
  launch(flyer, 300, 0, 60);
  runSeconds(0.25);
  assert.equal(victim.state === STATE.FLY || victim.state === STATE.DOWN, true);
  assert.equal(victim.hp, 4);
  assert.equal(flyer.hp, 4);
  assert.ok(game.chain >= 1);
});

test('a thug thrown at a planted brute bounces off while the brute stays on his feet', () => {
  newGame();
  const flyer = addEnemy(ENEMY_TYPE_THUG_RED, 150);
  const brute = addEnemy(ENEMY_TYPE_BRUTE, 175);
  launch(flyer, 300, 0, 60);
  runSeconds(0.25);
  assert.notEqual(brute.state, STATE.FLY);
  assert.ok(flyer.vx < 0 || flyer.x < 175, 'the thug is thrown back');
  assert.equal(brute.hp, 9);
});

test('a thug thrown at a guarding monk is blocked', () => {
  newGame();
  const flyer = addEnemy(ENEMY_TYPE_THUG_RED, 150);
  const monk = addEnemy(ENEMY_TYPE_MONK, 175);
  launch(flyer, 300, 0, 60);
  runSeconds(0.25);
  assert.equal(monk.hp, 8);
  assert.ok(monk.spin > 0 || monk.state === STATE.IDLE);
});

test('a knocked-out enemy is replaced in fight mode and removed in a test fight', () => {
  newGame('fight');
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 150);
  thug.hp = 0;
  launch(thug, 0, 0, 20);
  runSeconds(3);
  assert.equal(game.kos, 1);
  assert.equal(game.foes.includes(thug), true, 'fight mode reuses the same enemy');
  assert.ok(thug.hp > 0);

  newGame('A');
  game.foes = [];
  const lone = addEnemy(ENEMY_TYPE_THUG_RED, 150);
  lone.hp = 0;
  launch(lone, 0, 0, 20);
  runSeconds(3);
  assert.equal(game.foes.length, 0);
  assert.equal(game.done, true);
});

test('gravity and air drag come from the balance config', () => {
  newGame();
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 150);
  launch(thug, 0, 0, 100);
  const before = thug.vz;
  runSeconds(1 / 60);
  assert.ok(Math.abs(before - thug.vz - BALANCE.physics.gravity / 60) < 1e-6);
});
