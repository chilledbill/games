/**
 * Shared setup for the gameplay-logic tests. The tests run in plain Node with
 * no browser: the simulation modules never touch the DOM, so we can build a
 * game, put fighters where we want them, and step time forward.
 */
import { game } from '../src/core/GameState.js';
import { resetGame, updateGame } from '../src/core/Game.js';
import { createEnemy } from '../src/entities/EnemyRegistry.js';
import { applyTuningDefaults } from '../src/config/Balance.js';

/** One 60 fps frame. */
export const FRAME = 1 / 60;

/**
 * Start a clean game with no enemies. The player stands at (100, 145) facing right.
 * @param {string} mode 'fight', 'lab', 'A', 'B' or 'C'
 */
export function newGame(mode = 'fight') {
  applyTuningDefaults();
  game.mode = mode;
  game.lab = mode === 'lab';
  resetGame();
  game.foes = [];
  game.barrels = [];
  game.spikes = [];
  game.arrows = [];
  game.player.x = 100;
  game.player.y = 145;
  game.player.face = 1;
  // Nobody attacks unless a test asks for it.
  game.attackWait = 999;
  return game;
}

/** Add an enemy to the running game, already on its feet. */
export function addEnemy(kind, x, y = 145) {
  const enemy = createEnemy(kind, x, y);
  game.foes.push(enemy);
  return enemy;
}

/** Advance the simulation by `seconds` of game time in 60 fps steps. */
export function runSeconds(seconds) {
  const frames = Math.round(seconds / FRAME);
  for (let i = 0; i < frames; i++) {
    updateGame(FRAME);
  }
}
