/**
 * Base class for every enemy.
 *
 * It owns the data all enemies share (position, health, timers, knockback
 * state) and the AI skeleton: walk toward the player, wait for the attack
 * token, wind up, strike, recover.
 *
 * Enemy types change behaviour by overriding a few small methods:
 *   - `thinkSpecial(dt)`  take over the frame before the standard AI runs
 *   - `startStrike()` / `updateStrike(dt)`  what the attack does
 *   - the getters (`maxHealth`, `massFactor`, `profile`, `windupTime`)
 *
 * Being launched, flying, landing and getting up is handled by
 * systems/Physics.js, because it is the same for every type.
 */
import { game } from '../core/GameState.js';
import { clamp } from '../core/MathUtil.js';
import { BALANCE, SCENE, tuning } from '../config/Balance.js';
import { STATE } from './EnemyTypes.js';
import { patchAt } from '../systems/Spikes.js';
import { say, spark } from '../systems/Effects.js';
import { playNoise } from '../core/Audio.js';

/** Used to check a wait spot is not off the edge of the street. */
const WAIT_EDGE_CHECK_DISTANCE = 66;

export class Enemy {
  /**
   * @param {number} kind enemy type id, see EnemyTypes.js
   * @param {number} x
   * @param {number} y depth lane
   * @param {number} z height above the ground; above 0 the enemy drops in from the air
   */
  constructor(kind, x, y, z = 0) {
    this.kind = kind;

    // Fields below are reset on every respawn (see `respawn`).
    // Fields set here only once keep their value across respawns, as before.
    this.reel = 0;
    this.press = false;
    this.spin = 0;
    this.quick = false;
    this.hitDone = false;
    this.src = null;
    this.tx = 0;
    this.ty = 0;
    this.fromX = 0;
    this.fromY = 0;

    this.respawn(x, y, z);
  }

  /** Reset the body for a fresh life (also used for the first spawn). */
  respawn(x, y, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.hp = this.maxHealth;
    this.state = z ? STATE.DROP : STATE.IDLE;
    /** Seconds left in the current state. */
    this.timer = 0;
    /** White-flash time after being hit. */
    this.flash = 0;
    /** Spin angle while tumbling. */
    this.rot = 0;
    /** Facing: 1 = right, -1 = left. */
    this.face = -1;
    /** Enemies already hit by this flight, so one crash only counts once. */
    this.hits = new Set();
    /** Time until the next attack decision. */
    this.cool = 1.5;
    this.walking = false;
    this.wallCool = 0;
    this.spikeCool = 0;
    this.blastCool = 0;
    /** Knockback sliding speed (px/s) while still standing. */
    this.slide = 0;
  }

  // ---- type data: override in subclasses ----

  /** Starting health. */
  get maxHealth() {
    return BALANCE.enemies.health.thug;
  }

  /** How heavy this type is, before the Mass slider. */
  get massFactor() {
    return BALANCE.enemies.mass.thug;
  }

  /** Mass used by collision rules. */
  get mass() {
    return this.massFactor * tuning.mass;
  }

  /** Walking speeds, distances and timings for the standard AI. */
  get profile() {
    return BALANCE.enemies.thug;
  }

  /** Seconds between the attack starting and the strike landing. */
  get windupTime() {
    return tuning.windup;
  }

  /** True while the wind cannot move this enemy (a thug mid-swing, say). */
  isBraced() {
    return false;
  }

  /** True while the enemy blocks wind attacks (the monk on guard). */
  isGuarding() {
    return false;
  }

  /** A braced enemy ignores wind: flash, a BRACED label and a spark. */
  shrugOff() {
    this.flash = 0.08;
    say(this, 'BRACED');
    spark(this.x + this.face * 7, this.y - 14);
    playNoise(0.08, 2400, 0.3);
  }

  // ---- AI ----

  /**
   * Run one frame of AI. Called only while the enemy is on its feet.
   * @param {number} dt seconds
   */
  think(dt) {
    this.spin -= dt;
    if (this.thinkSpecial(dt)) return;
    this.walking = false;
    switch (this.state) {
      case STATE.IDLE:
        this.thinkIdle(dt);
        break;
      case STATE.WINDUP:
        if (this.timer <= 0) this.startStrike();
        break;
      case STATE.PUNCH:
        this.updateStrike(dt);
        if (this.timer <= 0) {
          this.state = STATE.RECOVER;
          this.timer = this.profile.recoverTime;
        }
        break;
      case STATE.DAZED:
        if (this.timer <= 0) this.state = STATE.IDLE;
        break;
      case STATE.RECOVER:
        if (this.timer <= 0) this.finishRecovery();
        break;
      default:
        break;
    }
  }

  /**
   * Type-specific behaviour that replaces the standard AI for this frame.
   * @returns {boolean} true when the frame has been fully handled
   */
  thinkSpecial(dt) {
    return false;
  }

  /** Begin the attack. Subclasses decide what the strike does. */
  startStrike() {}

  /** Per-frame work during the strike (for example the thug's lunge). */
  updateStrike(dt) {}

  finishRecovery() {
    this.state = STATE.IDLE;
    if (this === game.attacker) {
      game.attacker = null;
      game.attackWait = BALANCE.enemies.attackWaitAfterRecover;
    }
  }

  /** Standing around: attack if holding the attack token, otherwise hang back. */
  thinkIdle(dt) {
    const player = game.player;
    this.face = player.x < this.x ? -1 : 1;
    if (player.hp <= 0) return;
    let side = this.x < player.x ? -1 : 1;
    const profile = this.profile;
    if (this === game.attacker) {
      const gap = profile.attackGap;
      if (player.x + side * gap < SCENE.left || player.x + side * gap > SCENE.right) side = -side;
      const closeEnough = Math.abs(this.x - player.x) < profile.attackReach;
      const inLane = Math.abs(this.y - player.y) < profile.attackLaneTolerance;
      if (closeEnough && inLane) {
        this.state = STATE.WINDUP;
        this.timer = this.windupTime;
      } else {
        this.moveToward(
          player.x + side * gap,
          player.y,
          profile.approachSpeedX,
          profile.approachSpeedY,
          dt
        );
      }
    } else {
      // Everyone else hangs back and waits for a turn.
      const edge = WAIT_EDGE_CHECK_DISTANCE;
      if (player.x + side * edge < SCENE.left || player.x + side * edge > SCENE.right) side = -side;
      const rules = BALANCE.enemies;
      const waitX =
        player.x + side * (rules.waitDistanceBase + this.kind * rules.waitDistancePerType);
      const waitY = SCENE.top + rules.waitLaneTop + (this.kind % 3) * rules.waitLaneSpacing;
      this.moveToward(waitX, waitY, profile.waitSpeedX, profile.waitSpeedY, dt);
    }
  }

  /**
   * Walk toward a point at a given speed, never stepping onto spikes by choice.
   * @param {number} targetX
   * @param {number} targetY
   * @param {number} speedX px/s sideways
   * @param {number} speedY px/s in depth
   */
  moveToward(targetX, targetY, speedX, speedY, dt) {
    targetX = clamp(targetX, SCENE.left, SCENE.right);
    targetY = clamp(targetY, SCENE.top, SCENE.bottom);
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    let nextX = this.x + Math.sign(dx) * Math.min(Math.abs(dx), speedX * dt);
    let nextY = this.y + Math.sign(dy) * Math.min(Math.abs(dy), speedY * dt);
    const spikeAhead = !patchAt(this.x, this.y, 3) && patchAt(nextX, nextY, 3);
    if (spikeAhead) {
      // Slide around the patch instead of stepping onto it.
      const canSlideSideways = !patchAt(nextX, this.y, 3) && Math.abs(nextX - this.x) > 0.1;
      if (canSlideSideways) {
        nextY = this.y;
      } else {
        nextX = this.x;
        const patchMiddleY = (spikeAhead.y0 + spikeAhead.y1) / 2;
        nextY = this.y + (this.y < patchMiddleY ? -1 : 1) * speedY * dt;
      }
    }
    this.x = nextX;
    this.y = nextY;
    this.walking = Math.abs(dx) > 1 || Math.abs(dy) > 1;
  }
}
