// E01: helmeted -> warning -> instant impact -> exposed recovery -> hide.
import { EnemyBrain } from "./EnemyBrain.js";
import { rect, boundaryReach } from "../../combat/geometry.js";
import { strikePlayer } from "../../combat/attack.js";

const immunityFor = {
  helmeted: "helmeted",
  warning: "warning",
  recover: "recovery",
  hide: "hiding",
};
export class MettaurBrain extends EnemyBrain {
  restMode = "helmeted";
  immune(enemy) {
    return !!enemy.config.immunity[immunityFor[this.mode]];
  }
  // The same rectangle is drawn as the warning and tested for damage.
  area(enemy, game) {
    const { attack } = enemy.config,
      diameter = game.player.collider.radius * 2;
    return rect(
      Math.min(
        attack.length,
        boundaryReach(enemy.pose, enemy.pose.a, game.arena),
      ),
      (attack.widthDiameters * diameter) / 2,
    );
  }
  telegraph(enemy, game) {
    if (this.mode !== "warning") return null;
    return {
      area: this.area(enemy, game),
      fill: 1 - this.remaining / enemy.config.attack.windup,
    };
  }
  debugAreas(enemy, game) {
    return [
      { area: this.area(enemy, game), live: this.mode === "warning" },
    ];
  }
  step(enemy, game, dt, to) {
    const { config, pose } = enemy,
      { attack } = config;
    if (this.mode === "helmeted") {
      pose.a = to.angle;
      if (this.remaining <= 0) {
        // Direction locks here and does not change until the next cycle.
        this.enter("warning", attack.windup);
        game.emit("sound", 640, 0.12, "triangle", 0.05, 1.6);
      }
    } else if (this.remaining > 0) return;
    else if (this.mode === "warning") {
      const area = this.area(enemy, game);
      strikePlayer(game, enemy, area, attack);
      game.emit("rectFlash", pose, area);
      game.emit("shake", 0.15);
      game.emit("sound", 130, 0.22, "square", 0.08);
      this.enter("recover", attack.recovery);
    } else if (this.mode === "recover") this.enter("hide", config.hideTime);
    else this.rest(enemy);
  }
}
export const createBehavior = () => new MettaurBrain();
