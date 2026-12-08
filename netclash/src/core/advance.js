// Applies simulation speed. Large steps are split so fast playback stays stable.
export function advance(game, dt, movement, held, shooting, chipHeld) {
  const total = dt * (game.lab?.speed ?? 1);
  const steps = Math.max(1, Math.ceil(total * 30 - 1e-6));
  let effectsTime = 0;
  for (let i = 0; i < steps; i++)
    if (game.tick(total / steps, movement, held, shooting, chipHeld))
      effectsTime += total / steps;
  return effectsTime;
}
