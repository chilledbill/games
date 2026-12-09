/**
 * Small visual effects that gameplay triggers: dust, sparks, floating text.
 * They only push plain objects onto `game.parts` and `game.texts`; the
 * renderer decides how to draw them.
 */
import { game } from '../core/GameState.js';
import { rand } from '../core/MathUtil.js';

/** A puff of dust at the feet, used for landings and dodges. */
export function dust(x, y) {
  for (let i = 0; i < 7; i++) {
    game.parts.push({
      x: x + rand(-8, 8),
      y: y + rand(-2, 2),
      vx: rand(-30, 30),
      vy: rand(-25, -4),
      life: rand(0.15, 0.4),
      len: 2,
      c: '#a9a4bd',
    });
  }
}

/** A burst of gold and white sparks, used for blocks and metal hits. */
export function spark(x, y) {
  for (let i = 0; i < 10; i++) {
    game.parts.push({
      x,
      y,
      vx: rand(-90, 90),
      vy: rand(-70, 60),
      life: rand(0.08, 0.22),
      len: 2,
      c: i % 2 ? '#ffd27a' : '#ffffff',
    });
  }
}

/** Floating word above an enemy, e.g. BLOCKED or COUNTER. */
export function say(enemy, message) {
  game.texts.push({ x: enemy.x, y: enemy.y - enemy.z - 34, s: message, life: 0.7 });
}
