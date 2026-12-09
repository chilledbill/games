/**
 * The archer: keeps his distance and shoots along the player's lane, with a
 * red aim line as warning. Arrows can be returned with Gust, and an arrow
 * stops against a barrel. See systems/Hazards.js for arrow flight.
 */
import { game } from '../core/GameState.js';
import { playNoise } from '../core/Audio.js';
import { BALANCE, SCENE } from '../config/Balance.js';
import { Enemy } from './Enemy.js';
import { STATE } from './EnemyTypes.js';

export class Archer extends Enemy {
  get maxHealth() {
    return BALANCE.enemies.health.archer;
  }

  get massFactor() {
    return BALANCE.enemies.mass.archer;
  }

  /** @returns {boolean} true when the archer handled this frame himself */
  thinkSpecial(dt) {
    const rules = BALANCE.enemies.archer;
    const player = game.player;
    this.walking = false;
    this.cool -= dt;

    if (this.state === STATE.WINDUP) {
      if (this.timer <= 0) {
        this.shootArrow();
      }
      return true;
    }
    if (this.state !== STATE.IDLE) return false;

    this.face = player.x < this.x ? -1 : 1;
    if (player.hp <= 0) return true;
    const linedUp = Math.abs(this.y - player.y) < rules.laneTolerance;
    const farEnough = Math.abs(this.x - player.x) > rules.minShootDistance;
    if (this.cool <= 0 && linedUp && farEnough) {
      this.state = STATE.WINDUP;
      this.timer = rules.windupTime;
      return true;
    }
    let side = this.x < player.x ? -1 : 1;
    const spotX = player.x + side * rules.keepDistance;
    if (spotX < SCENE.left || spotX > SCENE.right) side = -side;
    this.moveToward(player.x + side * rules.keepDistance, player.y, rules.speedX, rules.speedY, dt);
    return true;
  }

  shootArrow() {
    const rules = BALANCE.enemies.archer;
    game.arrows.push({
      x: this.x + this.face * 9,
      y: this.y,
      z: rules.arrowHeight,
      vx: this.face * rules.arrowSpeed,
      vz: 0,
      mine: false,
      dead: false,
    });
    this.state = STATE.RECOVER;
    this.timer = rules.recoverTime;
    this.cool = rules.cooldown;
    playNoise(0.08, 3500, 0.3);
  }
}
