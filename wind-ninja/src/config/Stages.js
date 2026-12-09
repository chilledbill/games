/**
 * Hand-built test fights and the fight-mode starting lineup.
 *
 * Each test fight lists its enemies, spike patches and barrels. Coordinates are
 * scene pixels: x across (18..302), y is the depth lane (118..170).
 * To add a test arena, see "How to add a test arena" in the README.
 */
import {
  ENEMY_TYPE_THUG_RED,
  ENEMY_TYPE_THUG_GREEN,
  ENEMY_TYPE_THUG_PURPLE,
  ENEMY_TYPE_BRUTE,
  ENEMY_TYPE_MONK,
  ENEMY_TYPE_ARCHER,
} from '../entities/EnemyTypes.js';
import { SPIKE_TYPE_BUTTON, SPIKE_TYPE_TIMED } from '../systems/Spikes.js';
import { BARREL_TYPE_TNT, BARREL_TYPE_WOOD } from '../systems/Hazards.js';

/** Test fights start with enemies dropping in from this height, staggered by this much each. */
export const TEST_DROP_HEIGHT = 90;
export const TEST_DROP_STAGGER = 25;

/**
 * Test fight definitions, keyed by mode letter.
 *   foes:    [x, y, enemyType]
 *   spikes:  [x0, x1, y0, y1, type, buttonX, buttonY]  (button position only for 'button' traps)
 *   barrels: [type, x, y]
 */
export const TEST_FIGHTS = {
  A: {
    name: 'SPIKE TRAP',
    foes: [
      [225, 125, ENEMY_TYPE_THUG_RED],
      [255, 150, ENEMY_TYPE_THUG_GREEN],
      [278, 138, ENEMY_TYPE_THUG_PURPLE],
    ],
    spikes: [[128, 200, 130, 158, SPIKE_TYPE_BUTTON, 240, 124]],
    barrels: [],
  },
  B: {
    name: 'CHAIN REACTION',
    foes: [
      [200, 130, ENEMY_TYPE_THUG_RED],
      [235, 160, ENEMY_TYPE_THUG_GREEN],
      [262, 142, ENEMY_TYPE_THUG_PURPLE],
      [286, 124, ENEMY_TYPE_ARCHER],
    ],
    spikes: [],
    barrels: [
      [BARREL_TYPE_TNT, 196, 133],
      [BARREL_TYPE_TNT, 204, 151],
      [BARREL_TYPE_WOOD, 112, 126],
    ],
  },
  C: {
    name: 'HEAVY',
    foes: [
      [246, 146, ENEMY_TYPE_BRUTE],
      [212, 126, ENEMY_TYPE_THUG_RED],
      [276, 162, ENEMY_TYPE_THUG_GREEN],
    ],
    spikes: [[158, 204, 138, 160, SPIKE_TYPE_TIMED]],
    barrels: [
      [BARREL_TYPE_TNT, 140, 128],
      [BARREL_TYPE_WOOD, 282, 126],
    ],
  },
};

/**
 * The fight-mode opening lineup: [x, y, enemyType, dropHeight].
 * The monk and brute drop in from the sky; the thugs start on the street.
 */
export const FIGHT_START_ENEMIES = [
  [160, 140, ENEMY_TYPE_THUG_RED, 0],
  [215, 156, ENEMY_TYPE_THUG_GREEN, 0],
  [240, 128, ENEMY_TYPE_MONK, 120],
  [272, 150, ENEMY_TYPE_BRUTE, 150],
];
