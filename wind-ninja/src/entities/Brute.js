/**
 * The brute: slow, heavy and tough. Wind barely moves him. His attack is an
 * overhead double-fist slam that hits the instant the windup ends, with a
 * long recovery afterwards.
 */
import { game } from '../core/GameState.js';
import { playNoise } from '../core/Audio.js';
import { BALANCE } from '../config/Balance.js';
import { Enemy } from './Enemy.js';
import { STATE } from './EnemyTypes.js';
import { dust } from '../systems/Effects.js';
import { hitPlayer } from '../systems/Combat.js';

export class Brute extends Enemy {
  get maxHealth() {
    return BALANCE.enemies.health.brute;
  }

  get massFactor() {
    return BALANCE.enemies.mass.brute;
  }

  get profile() {
    return BALANCE.enemies.brute;
  }

  get windupTime() {
    return BALANCE.enemies.brute.windupTime;
  }

  startStrike() {
    const rules = BALANCE.enemies.brute;
    const player = game.player;
    this.state = STATE.PUNCH;
    this.timer = rules.punchTime;
    this.hitDone = false;
    playNoise(0.07, 900, 0.3);
    const ahead = (player.x - this.x) * this.face;
    const slamReachesPlayer =
      ahead > -rules.slamReachBehind &&
      ahead < rules.slamReachAhead &&
      Math.abs(player.y - this.y) < rules.slamLaneTolerance;
    if (slamReachesPlayer) hitPlayer(this.face, rules.damage);
    game.shake = 4;
    for (let i = 0; i < 3; i++) {
      dust(this.x + this.face * (14 + i * 10), this.y + (i - 1) * 9);
    }
  }
}
