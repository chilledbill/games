/**
 * The one place that owns the shared, changing state of a play session.
 *
 * Systems and entities import `game` and read or change these fields. Nothing
 * here knows how to draw, so gameplay never depends on rendering. Rendering
 * modules only read this object.
 *
 * `resetGame()` in Game.js is the only code that rebuilds it from scratch.
 */

/**
 * Game modes:
 *   'lab'   free roam with no enemies, used for tuning the scenery
 *   'fight' endless brawl with respawning enemies
 *   'A' | 'B' | 'C'  hand-built test fights (see config/Stages.js)
 */
export const MODE_LAB = 'lab';
export const MODE_FIGHT = 'fight';

export const game = {
  mode: 'A',
  /** True only in the lab mode. */
  lab: false,
  /** 0 = street, 1 = temple garden. Only the lab has the garden. */
  area: 0,
  /** Counts down while the screen fades after changing area. */
  fade: 0,

  /** @type {import('../entities/Player.js').Player} */
  player: null,
  /** @type {import('../entities/Enemy.js').Enemy[]} */
  foes: [],

  /** Seconds of play since the last reset. */
  t: 0,
  /** Seconds left of hit-stop: the whole simulation freezes. */
  stop: 0,
  /** Screen shake strength. Decays every frame. */
  shake: 0,

  /** Hit chain: consecutive labelled hits without taking damage. */
  chain: 0,
  chainTime: 0,
  bestChain: 0,
  /** Enemies knocked out this run (fight mode). */
  kos: 0,

  /** The one enemy currently allowed to attack, see AttackCoordinator. */
  attacker: null,
  attackWait: 0,

  /** Short-lived visual bits: speed streaks, dust, sparks. */
  parts: [],
  /** Floating text such as damage numbers and labels. */
  texts: [],
  /** Active wind impulses. They push cloth, leaves and scenery. */
  winds: [],

  // Stage hazards (see systems/Hazards.js and systems/Spikes.js).
  spikes: [],
  barrels: [],
  arrows: [],
  rings: [],
  scorch: [],
  /** Test-fight statistics shown on the results panel. */
  stats: null,
  /** True once a test fight has no enemies left. */
  done: false,

  /** Draw the hit-zone overlay (H key). */
  showZone: false,

  // Scenery state (see systems/Ambient.js). Purely visual.
  leaves: [],
  breezes: [],
  lanterns: [],
  banners: [],
  smoke: [],
  boards: [],
  crown: [],
  blossom: [],
  /** Wind impulses the garden fence has already counted. */
  gustSeen: new Set(),
};

/** True for the single-letter test fights ('A', 'B', 'C'). */
export function isTestMode() {
  return game.mode.length === 1;
}

/** Every logical time step runs `update` with this much game time at most. */
export const MAX_FRAME_TIME = 0.033;
