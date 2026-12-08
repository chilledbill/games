import { circle } from "../combat/geometry.js";
import { strikeArea } from "../combat/attack.js";
export function beginBurst(game) {
  const p = game.player,
    { burst, player: playerStats } = game.tuning;
  if (p.energy < playerStats.energyMax) return;
  p.energy = 0;
  p.atk = p.chip = p.aim = null;
  p.inv = Math.max(p.inv, burst.invulnerability);
  game.emit("burst", p.pose, burst.range);
  strikeArea(game, p, game.enemies, circle(burst.range), burst, {
    collider: true,
  });
  for (const shot of game.shots)
    if (shot.faction === "enemy") shot.destroy();
  game.hitstop = 0.12;
  game.emit("shake", 0.45);
  game.emit("sound", 80, 0.5, "sawtooth", 0.12, 6);
}
