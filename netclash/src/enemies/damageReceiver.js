import { playerStats } from "../config/player.js";
export class EnemyDamageReceiver {
  accepts(enemy) {
    return enemy.brain.mode !== "spawn";
  }

  onHit(enemy, game, damage, charge) {
    enemy.flash = 0.12;
    enemy.brain.onHit?.(enemy);
    if (charge) game.charge(damage * playerStats.energyPerDamage);
    game.emit(
      "number",
      enemy.pose,
      Math.round(damage),
      damage >= 25 ? "#ffd24a" : "#ffffff",
    );
    game.emit("particles", enemy.pose, enemy.config.color, 5);
  }

  onDeath(enemy, game) {
    game.emit("particles", enemy.pose, enemy.config.color, 18);
    game.removeEnemy(enemy);
    game.kos++;
    game.player.health.heal(playerStats.healPerKill);
    game.emit("sound", 220, 0.2, "triangle", 0.09, 0.25);
  }
}
