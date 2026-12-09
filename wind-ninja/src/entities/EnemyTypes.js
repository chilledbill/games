/**
 * Enemy type ids and behaviour states, plus small helpers that answer
 * "what kind of enemy is this?" without every file comparing raw numbers.
 *
 * The type id is stored on each enemy as `enemy.kind`. It also picks the
 * sprite set in rendering/Sprites.js, so a new enemy type needs an id here,
 * a class, a sprite, and an entry in entities/EnemyRegistry.js.
 */

export const ENEMY_TYPE_THUG_RED = 0;
export const ENEMY_TYPE_THUG_GREEN = 1;
export const ENEMY_TYPE_THUG_PURPLE = 2;
export const ENEMY_TYPE_BRUTE = 3;
export const ENEMY_TYPE_MONK = 4;
export const ENEMY_TYPE_ARCHER = 5;

/**
 * Everything an enemy can be doing. Values are plain strings so a debugger
 * shows something readable.
 */
export const STATE = {
  IDLE: 'idle',
  WINDUP: 'windup',
  PUNCH: 'punch',
  RECOVER: 'recover',
  /** Staggered but still on their feet. */
  DAZED: 'dazed',
  /** The monk's leaping counter-attack. */
  DIVE: 'dive',
  /** Being dragged toward the player by Pull. */
  PULLED: 'pulled',
  /** Launched through the air. */
  FLY: 'fly',
  DOWN: 'down',
  GET_UP: 'getup',
  /** Falling in from above when spawned. */
  DROP: 'drop',
  /** Knocked out; flickers, then is replaced or removed. */
  KO: 'ko',
};

/** States in which an enemy is on its feet and runs its own AI. */
export const STANDING_STATES = [
  STATE.IDLE,
  STATE.WINDUP,
  STATE.PUNCH,
  STATE.RECOVER,
  STATE.DAZED,
  STATE.DIVE,
];

/** States in which an enemy cannot be hit by wind or crashed into. */
export const OUT_OF_PLAY_STATES = [STATE.KO, STATE.DOWN, STATE.DROP];

export function isThug(enemy) {
  return enemy.kind < ENEMY_TYPE_BRUTE;
}

export function isBrute(enemy) {
  return enemy.kind === ENEMY_TYPE_BRUTE;
}

export function isMonk(enemy) {
  return enemy.kind === ENEMY_TYPE_MONK;
}

export function isArcher(enemy) {
  return enemy.kind === ENEMY_TYPE_ARCHER;
}

/** True while an enemy is lying down, out cold, or still dropping in. */
export function isOutOfPlay(enemy) {
  return OUT_OF_PLAY_STATES.includes(enemy.state);
}
