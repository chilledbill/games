// Shared state bookkeeping for the roster. Each enemy owns its own decisions.
export class EnemyBrain {
  mode = "spawn";
  remaining = 0;
  delay = 0; // extra wait before the first action, to stagger groups
  init(enemy) {
    this.remaining = enemy.config.spawnTime;
  }
  enter(mode, seconds) {
    this.mode = mode;
    this.remaining = seconds;
  }
  // Return to the neutral state.
  rest(enemy, extra = 0) {
    this.enter(this.restMode, enemy.config.attack.cooldown + extra);
  }
  // Drop any pending attack.
  cancel() {}
  immune() {
    return false;
  }
  telegraph() {
    return null;
  }
  // Shapes for the lab's hitbox overlay.
  debugAreas() {
    return [];
  }
  onHit(enemy) {
    if (enemy.config.stagger > 0 && this.mode !== "spawn") {
      this.cancel();
      this.enter("stun", enemy.config.stagger);
    }
  }
  update(enemy, game, dt) {
    this.remaining -= dt;
    if (this.mode === "spawn" || this.mode === "stun") {
      if (this.remaining <= 0)
        this.rest(enemy, this.mode === "spawn" ? this.delay : 0);
      return;
    }
    const dx = game.player.pose.x - enemy.pose.x,
      dz = game.player.pose.z - enemy.pose.z;
    this.step(enemy, game, dt, {
      dx,
      dz,
      distance: Math.hypot(dx, dz),
      angle: Math.atan2(dx, dz),
    });
  }
}
