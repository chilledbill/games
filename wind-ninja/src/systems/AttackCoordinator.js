/**
 * Only one thug at a time gets to attack. This hands out that "attack token".
 * Everyone else waits at a distance, which is what keeps the brawl readable.
 *
 * The monk and the archer ignore the token and act on their own timers, and a
 * thug busy working a spike button is skipped.
 */
import { game } from '../core/GameState.js';
import { BALANCE } from '../config/Balance.js';
import { STATE, STANDING_STATES, isMonk, isArcher } from '../entities/EnemyTypes.js';
import { isButtonOperator } from './Spikes.js';

export function updateAttackCoordinator(dt) {
  const player = game.player;
  const rules = BALANCE.enemies;
  if (game.attacker && !STANDING_STATES.includes(game.attacker.state)) {
    // The attacker was knocked off their feet: give the token back.
    game.attacker = null;
    game.attackWait = rules.attackWaitAfterTokenLost;
  }
  game.attackWait -= dt;
  if (game.attacker || game.attackWait > 0 || player.hp <= 0) return;

  const candidates = game.foes.filter(
    (enemy) =>
      enemy.state === STATE.IDLE && !isMonk(enemy) && !isArcher(enemy) && !isButtonOperator(enemy)
  );
  const distanceToPlayer = (enemy) => Math.hypot(enemy.x - player.x, enemy.y - player.y);
  candidates.sort((a, b) => distanceToPlayer(a) - distanceToPlayer(b));
  game.attacker = candidates[0] || null;
}
