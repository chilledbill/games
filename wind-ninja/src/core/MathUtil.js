/** Small shared math helpers. */

/** Random number between `min` (inclusive) and `max` (exclusive). */
export function rand(min, max) {
  return min + Math.random() * (max - min);
}

/** Keep `value` between `low` and `high`. */
export function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

/** -1, 0 or 1 depending on the sign of `value`. */
export function sign(value) {
  return Math.sign(value);
}
