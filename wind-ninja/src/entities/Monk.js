/**
 * The staff monk. He guards against wind while on his feet and turns the
 * player's own moves against them:
 *   Gust   -> BLOCKED  (staff spins, no effect)
 *   Pull   -> COUNTER  (rides the pull straight into a quick thrust)
 *   Updraft-> COUNTER  (flips off the updraft and dives onto the player)
 * He is only vulnerable while recovering from his own attack ("OPEN").
 */
import { game } from '../core/GameState.js';
import { playNoise } from '../core/Audio.js';
import { clamp } from '../core/MathUtil.js';
import { BALANCE, SCENE } from '../config/Balance.js';
import { Enemy } from './Enemy.js';
import { STATE } from './EnemyTypes.js';
import { dust, say, spark } from '../systems/Effects.js';
import { hitPlayer } from '../systems/Combat.js';

/** States in which the monk blocks wind: everything except recovering from his own attack. */
const GUARDING_STATES = [
  STATE.IDLE,
  STATE.WINDUP,
  STATE.PUNCH,
  STATE.DAZED,
  STATE.DIVE,
  STATE.GET_UP,
];

/** The dive peaks this high above the ground, and the first part of it is the jump. */
const DIVE_PEAK_HEIGHT = 55;
const DIVE_JUMP_FRACTION = 0.45;
const DIVE_FALL_FRACTION = 0.55;

export class Monk extends Enemy {
  get maxHealth() {
    return BALANCE.enemies.health.monk;
  }

  get massFactor() {
    return BALANCE.enemies.mass.monk;
  }

  isGuarding() {
    return GUARDING_STATES.includes(this.state);
  }

  // ---- reactions to the player's wind ----

  /** The staff spins and splits a Gust. */
  blockGust() {
    this.face = game.player.x < this.x ? -1 : 1;
    this.spin = BALANCE.enemies.monk.blockSpinTime;
    say(this, 'BLOCKED');
    spark(this.x + this.face * 10, this.y - 12);
    playNoise(0.1, 3000, 0.4);
  }

  /** Rides your pull straight into a strike. */
  counterPull() {
    this.face = game.player.x < this.x ? -1 : 1;
    this.state = STATE.WINDUP;
    this.timer = BALANCE.enemies.monk.counterWindupTime;
    this.quick = true;
    say(this, 'COUNTER');
    playNoise(0.1, 3000, 0.4);
  }

  /** Flips off your updraft and dives at you. */
  counterUpdraft() {
    this.state = STATE.DIVE;
    this.timer = BALANCE.enemies.monk.diveTime;
    this.fromX = this.x;
    this.fromY = this.y;
    this.z = 0;
    this.rot = 0;
    this.tx = game.player.x;
    this.ty = game.player.y;
    say(this, 'COUNTER');
    playNoise(0.15, 2500, 0.4);
  }

  // ---- AI ----

  /** @returns {boolean} true when the monk handled this frame himself */
  thinkSpecial(dt) {
    const rules = BALANCE.enemies.monk;
    const player = game.player;

    if (this.state === STATE.WINDUP) {
      if (this.timer <= 0) {
        this.state = STATE.PUNCH;
        this.timer = rules.thrustTime;
        this.quick = false;
        playNoise(0.08, 1200, 0.35);
      }
      return true;
    }

    if (this.state === STATE.PUNCH) {
      // A long lunging thrust.
      this.x = clamp(this.x + this.face * rules.thrustSpeed * dt, SCENE.left, SCENE.right);
      const ahead = (player.x - this.x) * this.face;
      if (ahead > -8 && ahead < 26 && Math.abs(player.y - this.y) < 9) hitPlayer(this.face);
      if (this.timer <= 0) this.startRecovery();
      return true;
    }

    if (this.state === STATE.DIVE) {
      this.updateDive();
      return true;
    }

    this.cool -= dt;
    if (this.state === STATE.IDLE && this.cool <= 0) {
      // He starts his thrust from further out than a thug.
      this.face = player.x < this.x ? -1 : 1;
      if (player.hp <= 0) return true;
      const closeEnough = Math.abs(this.x - player.x) < rules.startThrustDistance;
      const inLane = Math.abs(this.y - player.y) < rules.startThrustLane;
      if (closeEnough && inLane) {
        this.state = STATE.WINDUP;
        this.timer = rules.windupTime;
      } else {
        this.moveToward(
          player.x - this.face * rules.approachGap,
          player.y,
          rules.approachSpeedX,
          rules.approachSpeedY,
          dt
        );
      }
      return true;
    }
    // Waiting and recovering work like everyone else.
    return false;
  }

  startRecovery() {
    const rules = BALANCE.enemies.monk;
    this.state = STATE.RECOVER;
    this.timer = rules.recoverTime;
    this.cool = rules.cooldown;
  }

  /** The dive: jump, hang, then drop onto where the player was. */
  updateDive() {
    const rules = BALANCE.enemies.monk;
    const player = game.player;
    const progress = 1 - Math.max(0, this.timer) / rules.diveTime;
    const descent = Math.max(0, (progress - DIVE_JUMP_FRACTION) / DIVE_FALL_FRACTION);
    this.x = this.fromX + (this.tx - this.fromX) * descent;
    this.y = this.fromY + (this.ty - this.fromY) * descent;
    if (progress < DIVE_JUMP_FRACTION) {
      this.z = DIVE_PEAK_HEIGHT * Math.sin((progress / DIVE_JUMP_FRACTION) * (Math.PI / 2));
    } else {
      this.z = DIVE_PEAK_HEIGHT * (1 - descent * descent);
    }
    this.face = this.tx < this.fromX ? -1 : 1;
    if (this.timer <= 0) {
      this.z = 0;
      this.startRecovery();
      dust(this.x, this.y);
      game.shake = 3;
      playNoise(0.12, 400, 0.6);
      if (Math.abs(player.x - this.x) < 20 && Math.abs(player.y - this.y) < 12) {
        hitPlayer(this.face, rules.diveDamage);
      }
    }
  }
}
