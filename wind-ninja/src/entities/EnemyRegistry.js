/**
 * Maps each enemy type id to the class that implements it.
 *
 * To add an enemy: write a class that extends Enemy, give it an id in
 * EnemyTypes.js, register it here, and add its sprite in rendering/Sprites.js.
 */
import {
  ENEMY_TYPE_THUG_RED,
  ENEMY_TYPE_THUG_GREEN,
  ENEMY_TYPE_THUG_PURPLE,
  ENEMY_TYPE_BRUTE,
  ENEMY_TYPE_MONK,
  ENEMY_TYPE_ARCHER,
} from './EnemyTypes.js';
import { Thug } from './Thug.js';
import { Brute } from './Brute.js';
import { Monk } from './Monk.js';
import { Archer } from './Archer.js';

const ENEMY_CLASSES = {
  [ENEMY_TYPE_THUG_RED]: Thug,
  [ENEMY_TYPE_THUG_GREEN]: Thug,
  [ENEMY_TYPE_THUG_PURPLE]: Thug,
  [ENEMY_TYPE_BRUTE]: Brute,
  [ENEMY_TYPE_MONK]: Monk,
  [ENEMY_TYPE_ARCHER]: Archer,
};

/**
 * Create an enemy of the given type.
 * @param {number} kind one of the ENEMY_TYPE_* ids
 * @param {number} x
 * @param {number} y depth lane
 * @param {number} z start height; above 0 the enemy drops in from the air
 */
export function createEnemy(kind, x, y, z = 0) {
  const EnemyClass = ENEMY_CLASSES[kind];
  return new EnemyClass(kind, x, y, z);
}
