/**
 * The wind ninja. Holds the player's state and handles walking and dodging.
 * The wind moves themselves live in src/abilities/ and act on this object.
 */
import { BALANCE, SCENE } from '../config/Balance.js';
import { clamp } from '../core/MathUtil.js';

export class Player {
  constructor() {
    const rules = BALANCE.player;

    /** Position: x across, y is depth (lane), no z because the player never leaves the ground. */
    this.x = rules.startX;
    this.y = rules.startY;
    /** Facing: 1 = right, -1 = left. */
    this.face = 1;
    this.hp = rules.maxHealth;

    /** Walk animation phase and whether the player is moving this frame. */
    this.walk = 0;
    this.moving = false;
    /** Horizontal direction the player tried to move this frame (-1, 0, 1). */
    this.moveX = 0;

    // Timers in seconds. A move is ready when its cooldown is <= 0.
    /** Gust cooldown. */
    this.cool = 0;
    this.updraftCooldown = 0;
    this.pullCooldown = 0;
    this.dodgeCooldown = 0;
    /** Time left in the casting pose (the player cannot walk while casting). */
    this.cast = 0;
    /** Time left of the updraft / pull visual effects. */
    this.up = 0;
    this.pulling = 0;
    /** Which cast pose is showing, so the right effect is drawn. */
    this.lift = false;
    this.pullCast = false;
    /** Where the updraft column was drawn. */
    this.upX = 0;
    this.upY = 0;

    /** Stun time after a hit. */
    this.hurt = 0;
    /** Invulnerability time. */
    this.safe = 0;
    /** Time left in the current dodge, and its direction. */
    this.dodge = 0;
    this.ddx = 0;
    this.ddy = 0;
    /** Knockback sliding speed (px/s), fades quickly. */
    this.slide = 0;
    /** Time before spikes can hurt the player again. */
    this.spikeCool = 0;
  }

  get alive() {
    return this.hp > 0;
  }

  /** True when the player may start a new move. */
  get canAct() {
    return this.hurt <= 0 && this.hp > 0;
  }

  /**
   * Advance timers and move the player for one frame.
   * @param {number} dt seconds
   * @param {{x:number, y:number}} direction held direction, each axis -1, 0 or 1
   */
  update(dt, direction) {
    this.hurt -= dt;
    this.safe -= dt;
    this.cool -= dt;
    this.cast -= dt;
    this.updraftCooldown -= dt;
    this.up -= dt;
    this.pullCooldown -= dt;
    this.pulling -= dt;

    let moveX = direction.x;
    let moveY = direction.y;
    // No walking while casting, stunned, or down.
    if (this.cast > 0 || this.hurt > 0 || this.hp <= 0) {
      moveX = 0;
      moveY = 0;
    }
    this.moveX = moveX;
    this.moving = !!(moveX || moveY);
    if (moveX) this.face = moveX;

    this.dodge -= dt;
    this.dodgeCooldown -= dt;
    this.spikeCool -= dt;

    const dodging = this.dodge > 0;
    const dodge = BALANCE.dodge;
    const walk = BALANCE.player;
    const speedX = dodging ? this.ddx * dodge.speedX : moveX * walk.walkSpeedX;
    const speedY = dodging ? this.ddy * dodge.speedY : moveY * walk.walkSpeedY;
    this.x = clamp(this.x + (speedX + this.slide) * dt, SCENE.left + 4, SCENE.right - 4);
    this.y = clamp(this.y + speedY * dt, SCENE.top, SCENE.bottom);
    this.slide *= Math.pow(walk.slideDecayPerSecond, dt);
    this.walk = this.moving ? this.walk + dt * 9 : 0;
  }
}
