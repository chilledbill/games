/** Shared helpers for wind moves that reach out in front of the player. */
import { game } from '../core/GameState.js';

/**
 * Is `target` in front of the player, between `near` and `far` pixels away,
 * and no more than `depth` lanes off? (Negative `near` allows a little behind.)
 */
export function isInFront(target, near, far, depth) {
  const player = game.player;
  const distanceAhead = (target.x - player.x) * player.face;
  return distanceAhead >= near && distanceAhead <= far && Math.abs(target.y - player.y) <= depth;
}
