import { CombatBehavior } from "./CombatBehavior.js";
class ShooterBehavior extends CombatBehavior {
  direction(distance, config) {
    if (distance < config.retreatDistance) return -1;
    return distance > config.preferredDistance ? 1 : 0;
  }
  aimDuringWindup(config) {
    return this.remaining > config.lockTime;
  }
}
export const createBehavior = () => new ShooterBehavior();
