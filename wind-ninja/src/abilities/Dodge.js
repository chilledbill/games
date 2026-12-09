/** Dodge: a short, fast dash with brief invulnerability. Disabled in the lab. */
import { game } from '../core/GameState.js';
import { playNoise } from '../core/Audio.js';
import { readMoveDirection } from '../core/Input.js';
import { BALANCE } from '../config/Balance.js';
import { dust } from '../systems/Effects.js';

export function startDodge() {
  const player = game.player;
  const rules = BALANCE.dodge;
  if (game.lab || player.dodgeCooldown > 0 || !player.canAct) return;
  let { x: dashX, y: dashY } = readMoveDirection();
  // No direction held: hop backwards.
  if (!dashX && !dashY) dashX = -player.face;
  player.ddx = dashX;
  player.ddy = dashY;
  player.dodge = rules.duration;
  player.dodgeCooldown = rules.cooldown;
  player.safe = Math.max(player.safe, rules.invulnerableTime);
  player.cast = 0;
  player.slide = 0;
  game.stats.uses.dodge++;
  dust(player.x, player.y);
  playNoise(0.12, 2600, 0.25);
}
