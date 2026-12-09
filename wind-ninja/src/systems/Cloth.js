/**
 * Cloth physics for the ninja's scarf and the enemies' headband tails.
 *
 * Each piece of cloth is a chain of points (verlet integration): a point keeps
 * its momentum, gets pushed by wind and gravity, then is pulled back so it
 * stays a fixed distance from the point before it.
 * Purely cosmetic, but it is what makes wind visible on the characters.
 */
import { game } from '../core/GameState.js';
import { ageWinds } from './Wind.js';
import { STATE, isBrute } from '../entities/EnemyTypes.js';

/** Distance between two neighbouring cloth points, in pixels. */
const LINK_LENGTH = 2;
/** Cloth keeps this fraction of its speed each step, so it settles. */
const CLOTH_DAMPING = 0.88;
/** Distance a cloth's anchor can jump before the cloth is rebuilt in place. */
const SNAP_DISTANCE = 30;

/**
 * Where an enemy's headband is tied, following the body when it tumbles or lies down.
 * @returns {[number, number]} x and y of the knot
 */
export function headbandKnot(enemy) {
  const big = isBrute(enemy);
  const offsetX = -5;
  const offsetY = big ? -8 : -6;
  if (enemy.state === STATE.DOWN || enemy.state === STATE.KO) {
    const angle = (-enemy.face * Math.PI) / 2;
    return [
      enemy.x + offsetX * Math.cos(angle) - offsetY * Math.sin(angle),
      enemy.y - 5 + offsetX * Math.sin(angle) + offsetY * Math.cos(angle),
    ];
  }
  const angle = enemy.state === STATE.FLY ? enemy.rot * enemy.face : 0;
  const centerX = enemy.x;
  const centerY = enemy.y - enemy.z - (big ? 12 : 9.5) + (enemy.state === STATE.GET_UP ? 4 : 0);
  return [
    centerX + enemy.face * (offsetX * Math.cos(angle) - offsetY * Math.sin(angle)),
    centerY + offsetX * Math.sin(angle) + offsetY * Math.cos(angle),
  ];
}

/**
 * Advance one piece of cloth, creating it the first time (or after a big jump).
 * @param {object} owner object that stores the cloth
 * @param {string} key property name on the owner, e.g. 'scarf'
 * @param {number} anchorX where the first point is pinned
 * @param {number} anchorY
 * @param {number} length number of points
 * @param {number} floorY the cloth never sinks below this y
 * @param {number} back direction the cloth trails (-1 left, 1 right)
 * @param {number} breeze constant sideways drift
 * @param {number} weight constant downward pull
 * @param {number} phase offsets the flutter so pieces do not move in lockstep
 */
function stepCloth(owner, key, anchorX, anchorY, length, floorY, back, breeze, weight, phase, dt) {
  let points = owner[key];
  const tooFar = points && Math.hypot(points[0].x - anchorX, points[0].y - anchorY) > SNAP_DISTANCE;
  if (!points || tooFar) {
    points = owner[key] = Array.from({ length }, (_, i) => ({
      x: anchorX + back * i * LINK_LENGTH,
      y: anchorY,
      px: anchorX + back * i * LINK_LENGTH,
      py: anchorY,
    }));
  }
  points[0].x = anchorX;
  points[0].y = anchorY;
  for (let i = 1; i < length; i++) {
    const point = points[i];
    let forceX = back * breeze;
    let forceY = weight + Math.sin(game.t * 9 - i * 0.8 + phase) * breeze * 0.8;
    for (const wind of game.winds) {
      const inside =
        point.x > wind.x0 && point.x < wind.x1 && point.y > wind.y0 && point.y < wind.y1;
      if (inside) {
        forceX += wind.ax;
        // Gusts make the cloth whip.
        forceY += wind.ay + Math.sin(game.t * 40 - i * 1.7 + phase) * 600;
      }
    }
    const velocityX = (point.x - point.px) * CLOTH_DAMPING;
    const velocityY = (point.y - point.py) * CLOTH_DAMPING;
    point.px = point.x;
    point.py = point.y;
    point.x += velocityX + forceX * dt * dt;
    point.y += velocityY + forceY * dt * dt;
  }
  for (let i = 1; i < length; i++) {
    const previous = points[i - 1];
    const point = points[i];
    const dx = point.x - previous.x;
    const dy = point.y - previous.y;
    const distance = Math.hypot(dx, dy) || 1;
    point.x = previous.x + (dx / distance) * LINK_LENGTH;
    point.y = Math.min(floorY, previous.y + (dy / distance) * LINK_LENGTH);
  }
}

/** Age the wind and move every scarf and headband. */
export function updateCloth(dt) {
  ageWinds(dt);
  const player = game.player;
  const scarfY = player.hp > 0 ? player.y - 11.5 : player.y - 4;
  stepCloth(
    player,
    'scarf',
    player.x - player.face * 4,
    scarfY,
    9,
    player.y,
    -player.face,
    420,
    130,
    0,
    dt
  );
  for (const enemy of game.foes) {
    const [knotX, knotY] = headbandKnot(enemy);
    const back = -enemy.face;
    stepCloth(enemy, 'tailA', knotX, knotY, 6, enemy.y, back, 120, 260, enemy.kind * 2, dt);
    stepCloth(
      enemy,
      'tailB',
      knotX,
      knotY + 1,
      5,
      enemy.y,
      back,
      60,
      330,
      enemy.kind * 2 + 1.5,
      dt
    );
  }
}
