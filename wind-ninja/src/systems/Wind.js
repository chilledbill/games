/**
 * Wind impulses. Every wind move (and every explosion) adds a box of moving
 * air. Cloth, leaves, scenery, barrels and fence boards all feel the boxes
 * that overlap them, which is why one system can make the whole world react.
 */
import { game } from '../core/GameState.js';
import { tuning } from '../config/Balance.js';

/**
 * Add a short-lived box of wind.
 * @param {number} x0 left edge
 * @param {number} x1 right edge
 * @param {number} y0 top edge (screen y)
 * @param {number} y1 bottom edge (screen y)
 * @param {number} accelX push along x (negative = leftward)
 * @param {number} accelY push along y (negative = upward)
 * @param {number} life seconds before it fades away
 */
export function addWind(x0, x1, y0, y1, accelX, accelY, life) {
  game.winds.push({
    x0,
    x1,
    y0,
    y1,
    ax: accelX * tuning.power,
    ay: accelY * tuning.power,
    life,
  });
}

/** Total wind push felt by something standing at column `x`. Returns [ax, ay]. */
export function windAt(x) {
  let ax = 0;
  let ay = 0;
  for (const wind of game.winds) {
    if (x > wind.x0 - 8 && x < wind.x1 + 8) {
      ax += wind.ax;
      ay += wind.ay;
    }
  }
  return [ax, ay];
}

/** Age the wind boxes and drop the ones that ran out. */
export function ageWinds(dt) {
  for (const wind of game.winds) {
    wind.life -= dt;
  }
  game.winds = game.winds.filter((wind) => wind.life > 0);
}
