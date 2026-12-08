import { contains, enemyArea, overlaps } from "./geometry.js";
import { applyDamage } from "./damage.js";
import { Projectile } from "./Projectile.js";

export function strikeArea(
  game,
  source,
  targets,
  area,
  attack,
  { collider = false, closeHit = 0, gain = false } = {},
) {
  let hit = false;
  for (const target of [...targets]) {
    const pad = collider ? target.collider.radius : 0;
    if (
      contains(
        area,
        source.pose,
        target.pose,
        pad,
        closeHit ? closeHit + pad : 0,
      )
    )
      hit = applyDamage(game, target, source.pose, attack, gain) || hit;
  }
  return hit;
}
// Instant enemy attack: resolves once, against the player's body.
export function strikePlayer(game, enemy, area, attack) {
  const p = game.player;
  return (
    overlaps(area, enemy.pose, p.pose, p.collider.radius) &&
    applyDamage(game, p, enemy.pose, attack)
  );
}
export function release(game, enemy) {
  const area = enemyArea(enemy, game.arena),
    attack = enemy.config.attack;
  if (area.shape === "path") {
    game.shots.push(new Projectile(area, attack, { owner: enemy }));
    game.emit("sound", 520, 0.15, "sawtooth", 0.03);
  } else {
    strikeArea(game, enemy, [game.player], area, attack);
    game.emit("slash", enemy.pose, area, 0xffffff, 0.08, 0.55);
  }
  if (attack.impactShake) {
    game.emit("shake", attack.impactShake);
    game.emit("sound", 90, 0.3, "sawtooth", 0.1);
  }
}
