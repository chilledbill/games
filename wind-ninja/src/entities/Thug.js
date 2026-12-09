/**
 * The street thugs (three colours, same behaviour): wind up, then lunge at the
 * player with a fist. Once a thug commits to a swing he is "braced" and no
 * wind move can shift him, so the player has to act before the windup.
 *
 * One thug at a time may also be sent to work a spike-trap button; see
 * `operateButton`.
 */
import { game } from '../core/GameState.js';
import { playNoise } from '../core/Audio.js';
import { clamp } from '../core/MathUtil.js';
import { BALANCE, SCENE, tuning } from '../config/Balance.js';
import { Enemy } from './Enemy.js';
import { STATE } from './EnemyTypes.js';
import { dust, say } from '../systems/Effects.js';
import { hitPlayer } from '../systems/Combat.js';
import { patchAt, SPIKE_PHASE } from '../systems/Spikes.js';

/** How far right of the button the operator stands, and how long a press takes. */
const BUTTON_STAND_OFFSET = 11;
const BUTTON_PRESS_WINDUP = 0.4;
const BUTTON_PRESS_RECOVER = 0.5;
const BUTTON_REACHED_DISTANCE = 3;
const BUTTON_WALK_SPEED_X = 36;
const BUTTON_WALK_SPEED_Y = 28;

export class Thug extends Enemy {
  get maxHealth() {
    return BALANCE.enemies.health.thug;
  }

  isBraced() {
    const committedToSwing = this.state === STATE.WINDUP || this.state === STATE.PUNCH;
    return committedToSwing && !this.press;
  }

  startStrike() {
    this.state = STATE.PUNCH;
    this.timer = BALANCE.enemies.thug.punchTime;
    this.hitDone = false;
    playNoise(0.07, 900, 0.3);
    dust(this.x, this.y);
  }

  /** The lunge: carries the fist forward and hits whoever it reaches. */
  updateStrike(dt) {
    const rules = BALANCE.enemies.thug;
    const player = game.player;
    const lungeSpeed = tuning.lunge / rules.punchTime;
    const timeLeftInLunge = Math.min(dt, Math.max(0, this.timer + dt));
    this.x = clamp(this.x + this.face * lungeSpeed * timeLeftInLunge, SCENE.left, SCENE.right);
    const ahead = (player.x - this.x) * this.face;
    const reached =
      ahead > -rules.lungeReachBehind &&
      ahead < rules.lungeReachAhead &&
      Math.abs(player.y - this.y) < rules.lungeLaneTolerance;
    if (!this.hitDone && reached) {
      this.hitDone = hitPlayer(this.face, rules.damage);
    }
  }

  /** The thug at a spike button waits for the player to stand on the trap, then slams it. */
  thinkSpecial(dt) {
    const button = game.spikes.find((patch) => patch.op === this);
    return button ? this.operateButton(button, dt) : false;
  }

  /** @returns {boolean} true when the operator has handled this frame */
  operateButton(button, dt) {
    const player = game.player;
    const standX = button.bx + BUTTON_STAND_OFFSET;
    const standY = button.by;
    this.walking = false;
    if (this.state === STATE.WINDUP && this.press) {
      if (this.timer <= 0) {
        this.press = false;
        this.state = STATE.RECOVER;
        this.timer = BUTTON_PRESS_RECOVER;
        if (button.phase === SPIKE_PHASE.DOWN) {
          button.phase = SPIKE_PHASE.WARN;
          button.timer = tuning.spikeWarn;
          say(this, 'CLICK');
          playNoise(0.08, 1800, 0.7);
        }
      }
      return true;
    }
    if (this.state !== STATE.IDLE) return false;
    this.press = false;
    if (Math.hypot(this.x - standX, this.y - standY) > BUTTON_REACHED_DISTANCE) {
      this.face = standX < this.x ? -1 : 1;
      this.moveToward(standX, standY, BUTTON_WALK_SPEED_X, BUTTON_WALK_SPEED_Y, dt);
      return true;
    }
    this.face = -1;
    const playerOnTrap = patchAt(player.x, player.y, 4, (patch) => patch === button);
    if (player.hp > 0 && button.phase === SPIKE_PHASE.DOWN && button.timer <= 0 && playerOnTrap) {
      this.state = STATE.WINDUP;
      this.timer = BUTTON_PRESS_WINDUP;
      this.press = true;
    }
    return true;
  }
}
