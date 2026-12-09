import test from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/GameState.js';
import { BALANCE, tuning } from '../src/config/Balance.js';
import { createEnemy } from '../src/entities/EnemyRegistry.js';
import { Thug } from '../src/entities/Thug.js';
import { Brute } from '../src/entities/Brute.js';
import { Monk } from '../src/entities/Monk.js';
import { Archer } from '../src/entities/Archer.js';
import {
  ENEMY_TYPE_THUG_RED,
  ENEMY_TYPE_THUG_GREEN,
  ENEMY_TYPE_THUG_PURPLE,
  ENEMY_TYPE_BRUTE,
  ENEMY_TYPE_MONK,
  ENEMY_TYPE_ARCHER,
  STATE,
  isBrute,
  isThug,
} from '../src/entities/EnemyTypes.js';
import { updateAttackCoordinator } from '../src/systems/AttackCoordinator.js';
import { newGame, addEnemy, runSeconds, FRAME } from './helpers.js';

test('the registry builds the right class and health for every enemy type', () => {
  const expected = [
    [ENEMY_TYPE_THUG_RED, Thug, 5],
    [ENEMY_TYPE_THUG_GREEN, Thug, 5],
    [ENEMY_TYPE_THUG_PURPLE, Thug, 5],
    [ENEMY_TYPE_BRUTE, Brute, 10],
    [ENEMY_TYPE_MONK, Monk, 8],
    [ENEMY_TYPE_ARCHER, Archer, 4],
  ];
  for (const [kind, EnemyClass, health] of expected) {
    const enemy = createEnemy(kind, 150, 145);
    assert.ok(enemy instanceof EnemyClass, `kind ${kind}`);
    assert.equal(enemy.hp, health);
    assert.equal(enemy.kind, kind);
  }
});

test('type helpers agree with the type ids', () => {
  assert.ok(isThug({ kind: ENEMY_TYPE_THUG_PURPLE }));
  assert.ok(!isThug({ kind: ENEMY_TYPE_BRUTE }));
  assert.ok(isBrute({ kind: ENEMY_TYPE_BRUTE }));
});

test('an enemy spawned in the air drops in and then starts fighting', () => {
  newGame();
  const enemy = createEnemy(ENEMY_TYPE_THUG_RED, 150, 145, 100);
  game.foes.push(enemy);
  assert.equal(enemy.state, STATE.DROP);
  runSeconds(1.5);
  assert.equal(enemy.state, STATE.IDLE);
  assert.equal(enemy.z, 0);
});

test('only one thug at a time holds the attack token', () => {
  newGame();
  game.attackWait = 0;
  const a = addEnemy(ENEMY_TYPE_THUG_RED, 130);
  addEnemy(ENEMY_TYPE_THUG_GREEN, 200);
  addEnemy(ENEMY_TYPE_THUG_PURPLE, 260);
  updateAttackCoordinator(FRAME);
  assert.equal(game.attacker, a, 'the nearest thug gets the token');
  updateAttackCoordinator(FRAME);
  assert.equal(game.attacker, a, 'nobody else takes it while it is held');
});

test('the monk and the archer never take the attack token', () => {
  newGame();
  game.attackWait = 0;
  addEnemy(ENEMY_TYPE_MONK, 120);
  addEnemy(ENEMY_TYPE_ARCHER, 130);
  updateAttackCoordinator(FRAME);
  assert.equal(game.attacker, null);
});

test('the token comes back when the attacker is knocked off their feet', () => {
  newGame();
  game.attackWait = 0;
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 130);
  updateAttackCoordinator(FRAME);
  thug.state = STATE.FLY;
  updateAttackCoordinator(FRAME);
  assert.equal(game.attacker, null);
  assert.ok(game.attackWait > 0);
});

test('a thug with the token winds up, lunges and hits the player, then recovers', () => {
  newGame();
  game.attackWait = 0;
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 100 + 30);
  const seen = new Set();
  for (let i = 0; i < 180; i++) {
    game.player.safe = 0;
    // Keep the player planted so only the thug's AI is under test.
    game.player.x = 100;
    runSeconds(FRAME);
    seen.add(thug.state);
    if (game.player.hp < 8) break;
  }
  assert.ok(seen.has(STATE.WINDUP), 'winds up first');
  assert.ok(seen.has(STATE.PUNCH), 'then lunges');
  assert.ok(game.player.hp < 8, 'and the lunge hits');
});

test('the thug windup length follows its slider', () => {
  newGame();
  tuning.windup = 0.9;
  assert.equal(addEnemy(ENEMY_TYPE_THUG_RED, 150).windupTime, 0.9);
  assert.equal(addEnemy(ENEMY_TYPE_BRUTE, 160).windupTime, BALANCE.enemies.brute.windupTime);
});

test('the brute slam hits the instant its windup ends and does 2 damage', () => {
  newGame();
  const brute = addEnemy(ENEMY_TYPE_BRUTE, 100 + 20);
  brute.face = -1;
  brute.state = STATE.WINDUP;
  brute.timer = 0;
  runSeconds(FRAME);
  assert.equal(brute.state, STATE.PUNCH);
  assert.equal(game.player.hp, 8 - BALANCE.enemies.brute.damage);
});

test('the archer shoots along the player lane from a distance', () => {
  newGame();
  const archer = addEnemy(ENEMY_TYPE_ARCHER, 100 + 120);
  archer.cool = 0;
  let shot = false;
  for (let i = 0; i < 120 && !shot; i++) {
    game.player.safe = 99;
    runSeconds(FRAME);
    shot = game.arrows.some((arrow) => !arrow.mine);
  }
  assert.ok(shot, 'an arrow is in flight');
  assert.equal(archer.cool > 0, true, 'and the archer has to wait before shooting again');
});

test('enemies never choose to walk onto rising spikes', () => {
  newGame();
  game.spikes.push({
    x0: 150,
    x1: 200,
    y0: 130,
    y1: 160,
    type: 'timed',
    bx: 0,
    by: 0,
    phase: 'up',
    timer: 99,
    op: null,
  });
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 215, 145);
  thug.moveToward(100, 145, 60, 60, 1);
  const inside = thug.x > 150 && thug.x < 200 && thug.y > 130 && thug.y < 160;
  assert.equal(inside, false);
});
