export class EnemyDamageReceiver {
  accepts(enemy, game) {
    if (enemy.brain.mode === "spawn") return false;
    if (!enemy.brain.immune?.(enemy)) return true;
    game.emit("number", enemy.pose, "GUARD", "#9fc4ff");
    return false;
  }

  onHit(enemy, game, damage, charge, attack) {
    enemy.flash = 0.12;
    if (attack?.interrupts !== false) enemy.brain.onHit?.(enemy);
    if (charge) game.charge(damage * game.tuning.player.energyPerDamage);
    game.emit(
      "number",
      enemy.pose,
      Math.round(damage),
      damage >= 25 ? "#ffd24a" : "#ffffff",
      attack?.fx ? "big" : "",
    );
    if (attack?.fx) {
      // Heavier chip hits freeze and shake longer.
      game.hitstop = Math.max(game.hitstop, Math.min(0.13, 0.03 + damage * 0.0012));
      game.emit("shake", Math.min(0.4, 0.08 + damage * 0.004));
      game.emit("chipHit", enemy.pose, attack.fx, damage, !enemy.health.current);
    }
    game.emit("particles", enemy.pose, enemy.config.color, 5);
  }

  onDeath(enemy, game) {
    enemy.brain.onDeath?.(enemy, game);
    game.emit("particles", enemy.pose, enemy.config.color, 18);
    game.removeEnemy(enemy);
    game.kos++;
    game.player.health.heal(game.tuning.player.healPerKill);
    game.emit("sound", 220, 0.2, "triangle", 0.09, 0.25);
  }
}
