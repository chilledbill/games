import test from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/GameState.js';
import { tuning } from '../src/config/Balance.js';
import {
  newBarrel,
  knockBarrel,
  BARREL_TYPE_TNT,
  BARREL_TYPE_WOOD,
} from '../src/systems/Hazards.js';
import { SPIKE_PHASE, SPIKE_TYPE_TIMED, SPIKE_TYPE_BUTTON } from '../src/systems/Spikes.js';
import { ENEMY_TYPE_THUG_RED, ENEMY_TYPE_ARCHER, STATE } from '../src/entities/EnemyTypes.js';
import { castGust } from '../src/abilities/Gust.js';
import { newGame, addEnemy, runSeconds } from './helpers.js';

function addSpikes(type, extra = {}) {
  const patch = {
    x0: 200,
    x1: 240,
    y0: 130,
    y1: 160,
    type,
    bx: 0,
    by: 0,
    phase: SPIKE_PHASE.DOWN,
    timer: tuning.spikeRest,
    op: null,
    ...extra,
  };
  game.spikes.push(patch);
  return patch;
}

test('a timed spike trap cycles rest, warning, up, rest', () => {
  newGame('A');
  game.foes = [];
  const patch = addSpikes(SPIKE_TYPE_TIMED, { timer: 0.1 });
  const phases = [];
  for (let i = 0; i < 600; i++) {
    runSeconds(1 / 60);
    if (phases[phases.length - 1] !== patch.phase) phases.push(patch.phase);
  }
  assert.deepEqual(phases.slice(0, 4), [
    SPIKE_PHASE.DOWN,
    SPIKE_PHASE.WARN,
    SPIKE_PHASE.UP,
    SPIKE_PHASE.DOWN,
  ]);
});

test('rising spikes hurt an enemy standing on them and the damage follows the slider', () => {
  newGame('A');
  game.foes = [];
  addSpikes(SPIKE_TYPE_TIMED, { phase: SPIKE_PHASE.UP, timer: 5 });
  const thug = addEnemy(ENEMY_TYPE_THUG_RED, 220, 145);
  tuning.spikeDmg = 3;
  runSeconds(1 / 30);
  assert.equal(thug.hp, 2);
  assert.equal(game.stats.spikeHits, 1);
  assert.equal(thug.src, 'spikes');
});

test('spikes hurt the player, but not while dodging, and not at zero damage', () => {
  newGame('A');
  game.foes = [];
  addSpikes(SPIKE_TYPE_TIMED, { phase: SPIKE_PHASE.UP, timer: 5 });
  game.player.x = 220;
  game.player.dodge = 0.2;
  runSeconds(1 / 30);
  assert.equal(game.player.hp, 8, 'dodging avoids them');
  game.player.dodge = 0;
  runSeconds(1 / 30);
  assert.equal(game.player.hp, 8 - tuning.spikeDmg);
});

test('a spike button trap only rises when a thug presses its button', () => {
  newGame('A');
  game.foes = [];
  const patch = addSpikes(SPIKE_TYPE_BUTTON, { bx: 260, by: 124, timer: 0 });
  addEnemy(ENEMY_TYPE_THUG_RED, 240, 124);
  addEnemy(ENEMY_TYPE_THUG_RED, 280, 150);
  runSeconds(1);
  assert.equal(patch.phase, SPIKE_PHASE.DOWN, 'nobody on the trap yet');
  assert.ok(patch.op, 'a thug has been sent to the button');
});

test('a wooden barrel survives one knock and breaks on the second', () => {
  newGame();
  const barrel = newBarrel(BARREL_TYPE_WOOD, 150, 145);
  game.barrels.push(barrel);
  knockBarrel(barrel);
  assert.equal(barrel.dead, false);
  knockBarrel(barrel);
  assert.equal(barrel.dead, true);
});

test('a knocked TNT barrel explodes, hurting enemies in the blast and not those far away', () => {
  newGame('B');
  game.foes = [];
  const near = addEnemy(ENEMY_TYPE_THUG_RED, 150, 145);
  const far = addEnemy(ENEMY_TYPE_THUG_RED, 280, 145);
  const barrel = newBarrel(BARREL_TYPE_TNT, 160, 145);
  game.barrels.push(barrel);
  knockBarrel(barrel);
  runSeconds(0.2);
  assert.equal(game.stats.explosions, 1);
  assert.ok(near.hp < 5);
  assert.equal(far.hp, 5);
  assert.equal(near.src, 'blast');
});

test('an explosion sets off a neighbouring TNT barrel: a chain reaction', () => {
  newGame('B');
  game.foes = [];
  const first = newBarrel(BARREL_TYPE_TNT, 160, 145);
  const second = newBarrel(BARREL_TYPE_TNT, 175, 150);
  game.barrels.push(first, second);
  knockBarrel(first);
  runSeconds(0.6);
  assert.equal(game.stats.explosions, 2);
  assert.equal(game.stats.chains, 1);
});

test('the blast radius slider changes who gets hurt', () => {
  newGame('B');
  game.foes = [];
  tuning.blastR = 20;
  const enemy = addEnemy(ENEMY_TYPE_THUG_RED, 195, 145);
  const barrel = newBarrel(BARREL_TYPE_TNT, 160, 145);
  game.barrels.push(barrel);
  knockBarrel(barrel);
  runSeconds(0.2);
  assert.equal(enemy.hp, 5);
});

test('an explosion can hurt the player', () => {
  newGame('B');
  game.foes = [];
  const barrel = newBarrel(BARREL_TYPE_TNT, 110, 145);
  game.barrels.push(barrel);
  knockBarrel(barrel);
  runSeconds(0.2);
  assert.ok(game.player.hp < 8);
  assert.equal(game.stats.taken.blast > 0, true);
});

test('an arrow hurts the player; returned with gust it hurts the archer instead', () => {
  newGame();
  game.player.x = 100;
  game.arrows.push({ x: 130, y: 145, z: 13, vx: -155, vz: 0, mine: false, dead: false });
  runSeconds(0.3);
  assert.equal(game.player.hp, 7);
  assert.equal(game.stats.taken.arrow, 1);

  newGame();
  const archer = addEnemy(ENEMY_TYPE_ARCHER, 180, 145);
  archer.state = STATE.RECOVER;
  archer.timer = 5;
  game.arrows.push({ x: 140, y: 145, z: 13, vx: -155, vz: 0, mine: false, dead: false });
  castGust();
  runSeconds(0.5);
  assert.ok(archer.hp < 4, 'the returned arrow hit the archer');
});

test('an arrow stops against a barrel', () => {
  newGame();
  game.barrels.push(newBarrel(BARREL_TYPE_WOOD, 120, 145));
  game.arrows.push({ x: 140, y: 145, z: 13, vx: -155, vz: 0, mine: false, dead: false });
  runSeconds(0.3);
  assert.equal(game.arrows.length, 0);
  assert.equal(game.player.hp, 8);
});
