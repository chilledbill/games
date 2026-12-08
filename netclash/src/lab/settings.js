import { createTuning } from "../config/tuning.js";
// Everything the lab remembers between encounter resets (not across reloads).
export function createLabState() {
  return {
    tuning: createTuning(),
    width: 24,
    depth: 24,
    speed: 1,
    invulnerable: false,
    aiPaused: false,
    hitboxes: false,
    states: true,
    roster: [],
    wave: 0, // last wave summoned
  };
}
