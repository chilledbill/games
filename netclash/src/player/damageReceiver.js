import { playerStats } from "../config/player.js";

export class PlayerDamageReceiver {
  get defaultKnockback() {
    return playerStats.hitKnockback;
  }

  accepts(player, game) {
    if (game.state !== "play" || !game.playerDamage) return false;
    if (player.inv <= 0) {
      if (!game.lab?.invulnerable) return true;
      game.emit("number", player.pose, "BLOCKED", "#9fc4ff");
      return false;
    }
    if (player.dashT > 0 && !player.perfect) {
      player.perfect = true;
      game.slowmo = game.tuning.dash.slowmo;
      game.charge(game.tuning.dash.perfectEnergy);
      game.emit("number", player.pose, "PERFECT", "#8dff9e");
      game.emit("sound", 900, 0.25, "sine", 0.08, 1.8);
    }
    return false;
  }

  onHit(player, game, damage) {
    player.inv = playerStats.hitInvulnerability;
    game.hitstop = 0.06;
    game.emit("shake", 0.3);
    game.emit("number", player.pose, "-" + damage, "#ff4d8d");
    game.emit("sound", 150, 0.2, "sawtooth", 0.09);
    game.emit("vibrate", 40);
  }

  onDeath(player, game) {
    game.state = "over";
    game.emit("over", game.wave, game.kos);
  }
}
