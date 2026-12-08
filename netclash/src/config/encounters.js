// Survival waves and lab presets use the approved roster only.
const M = "mettaur",
  C = "canodumb",
  S = "swordy";
const opening = [[M], [C], [S], [M, C], [M, S], [C, S], [M, C, S]];
const later = [
  [M, M, C, S],
  [M, C, C, S],
  [M, C, S, S],
];
export function encounter(wave) {
  const list =
    opening[wave - 1] ?? later[(wave - opening.length - 1) % later.length];
  return {
    title: "WAVE " + wave,
    groups: [M, C, S]
      .map((id) => [id, list.filter((x) => x === id).length])
      .filter(([, count]) => count),
  };
}
// Seconds between enemies' first actions, so a group does not strike as one.
export const stagger = 0.7;

// Fixed starting points around a player at the centre.
const A = [0, -6],
  B = [-6, 0],
  D = [6, 1];
const preset = (name, ...enemies) => ({ name, enemies });
export const presets = [
  preset("Mettaur", [M, A]),
  preset("Canodumb", [C, A]),
  preset("Swordy", [S, A]),
  preset("Two Mettaurs", [M, A], [M, B]),
  preset("Two Canodumbs", [C, A], [C, B]),
  preset("Two Swordys", [S, A], [S, B]),
  preset("Mettaur + Canodumb", [M, A], [C, B]),
  preset("Mettaur + Swordy", [M, A], [S, B]),
  preset("Canodumb + Swordy", [C, A], [S, B]),
  preset("Mettaur + Canodumb + Swordy", [M, A], [C, B], [S, D]),
  preset("Classic Mettaur", ["classicMettaur", A]),
];
