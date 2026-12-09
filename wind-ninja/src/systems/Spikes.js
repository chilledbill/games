/**
 * Spike traps: floor patches that rise, hurt whatever stands on them, then sink.
 *
 * Two kinds:
 *   'timed'  cycles by itself: rest -> warn -> up
 *   'button' only rises when a thug presses its button (see Thug.operateButton)
 *
 * Damage to fighters is applied in Hazards.js; this file owns the patch
 * state and the questions other code asks about it.
 */
import { game } from '../core/GameState.js';
import { playNoise } from '../core/Audio.js';
import { tuning } from '../config/Balance.js';
import { STATE, isThug } from '../entities/EnemyTypes.js';

export const SPIKE_PHASE = {
  /** Safe to stand on. */
  DOWN: 'down',
  /** Flashing red: about to rise. */
  WARN: 'warn',
  /** Dangerous. */
  UP: 'up',
};

export const SPIKE_TYPE_TIMED = 'timed';
export const SPIKE_TYPE_BUTTON = 'button';

/** Phases that count as "on the spikes" by default: rising or up (not resting). */
const isNotResting = (patch) => patch.phase !== SPIKE_PHASE.DOWN;

/**
 * Find the spike patch covering a point, or undefined.
 * @param {number} x
 * @param {number} y
 * @param {number} padding grow the patch by this much on every side
 * @param {(patch: object) => boolean} phaseFilter which phases count
 */
export function patchAt(x, y, padding = 0, phaseFilter = isNotResting) {
  return game.spikes.find(
    (patch) =>
      phaseFilter(patch) &&
      x > patch.x0 - padding &&
      x < patch.x1 + padding &&
      y > patch.y0 - padding &&
      y < patch.y1 + padding
  );
}

/** True if this enemy is currently the one working a spike button. */
export function isButtonOperator(enemy) {
  return game.spikes.some((patch) => patch.op === enemy);
}

/** Advance every patch's timer and pick who works each button. */
export function updateSpikes(dt) {
  for (const patch of game.spikes) {
    patch.timer -= dt;
    if (patch.phase === SPIKE_PHASE.WARN && patch.timer <= 0) {
      patch.phase = SPIKE_PHASE.UP;
      patch.timer = tuning.spikeUp;
      playNoise(0.14, 3200, 0.6);
      game.shake = Math.max(game.shake, 2);
    } else if (patch.phase === SPIKE_PHASE.UP && patch.timer <= 0) {
      patch.phase = SPIKE_PHASE.DOWN;
      patch.timer = tuning.spikeRest;
      playNoise(0.1, 900, 0.3);
    } else if (
      patch.phase === SPIKE_PHASE.DOWN &&
      patch.type === SPIKE_TYPE_TIMED &&
      patch.timer <= 0
    ) {
      patch.phase = SPIKE_PHASE.WARN;
      patch.timer = tuning.spikeWarn;
      playNoise(0.08, 1800, 0.3);
    }
    if (patch.type !== SPIKE_TYPE_BUTTON) continue;
    updateButtonOperator(patch);
  }
}

/** Choose which thug stands at a button. The last enemy standing gives it up and fights. */
function updateButtonOperator(patch) {
  const stillFighting = (enemy) => game.foes.includes(enemy) && enemy.hp > 0;
  if (game.foes.length < 2) {
    patch.op = null;
  } else if (!patch.op || !stillFighting(patch.op)) {
    patch.op =
      game.foes.find(
        (enemy) =>
          enemy.hp > 0 && isThug(enemy) && enemy !== game.attacker && enemy.state !== STATE.DROP
      ) || null;
  }
}
