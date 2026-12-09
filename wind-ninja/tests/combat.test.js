import test from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/GameState.js';
import { tuning } from '../src/config/Balance.js';
import { impactDamage, hitPlayer, hurt, damage, launch } from '../src/systems/Combat.js';
import { ENEMY_TYPE_THUG_RED, ENEMY_TYPE_BRUTE, STATE } from '../src/entities/EnemyTypes.js';
import { newGame, addEnemy } from './helpers.js';

test('collisions below the minimum speed do no damage', () => {
  newGame();
  assert.equal(impactDamage(tuning.minSpeed - 1, 1), 0);
});

test('faster and heavier collisions hurt more, and there is always at least 1', () => {
  newGame();
  const soft = impactDamage(tuning.minSpeed, 1);
  const fast = impactDamage(tuning.minSpeed + 150, 1);
  const heavy = impactDamage(tuning.minSpeed + 150, 2.5);
  assert.equal(soft, 1);
  assert.ok(fast > soft);
  assert.ok(heavy > fast);
});

test('wall damage of zero turns collision damage off', () => {
  newGame();
  tuning.wallDmg = 0;
  assert.equal(impactDamage(300, 1), 0);
});

test('the player takes a hit, is knocked back, and is briefly invulnerable', () => {
  newGame();
  const player = game.player;
  assert.equal(hitPlayer(1, 2, 'melee'), true);
  assert.equal(player.hp, 6);
  assert.ok(player.slide > 0);
  assert.ok(player.safe > 0);
  assert.equal(game.stats.taken.melee, 2);
  // A second hit during invulnerability is ignored.
  assert.equal(hitPlayer(1, 2, 'melee'), false);
  assert.equal(player.hp, 6);
});

test('a labelled hit builds the chain and getting hit breaks it', () => {
  newGame();
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 150);
  hurt(thug, 1, 'CRASH!');
  hurt(thug, 1, 'CRASH!');
  assert.equal(game.chain, 2);
  assert.equal(game.bestChain >= 2, true);
  hitPlayer(-1, 1, 'melee');
  assert.equal(game.chain, 0);
});

test('damage records what dealt it and launches an enemy that dropped to zero health', () => {
  newGame();
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 150);
  damage(thug, 99, 'spikes', 'SPIKE IMPACT');
  assert.equal(thug.src, 'spikes');
  assert.equal(thug.state, STATE.FLY);
  assert.ok(thug.hp <= 0);
});

test('launch throws an enemy sideways and turns it to face where it came from', () => {
  newGame();
  const brute = addEnemy(ENEMY_TYPE_BRUTE, 150);
  launch(brute, 200, 0, 90);
  assert.equal(brute.state, STATE.FLY);
  assert.equal(brute.face, -1);
});
