import { createPlayer, updatePlayer } from "../player/controller.js";
import { createEnemy } from "../enemies/registry.js";
import { encounter } from "../config/encounters.js";
import { playerStats } from "../config/player.js";
export class Game {
  constructor(emit = () => {}) {
    this.emit = emit;
    this.playerDamage = true;
    this.reset();
    this.state = "menu";
  }
  reset() {
    for (const e of [...(this.enemies ?? []), ...(this.shots ?? [])])
      e.destroy();
    this.player?.destroy();
    this.player = createPlayer();
    this.enemies = [];
    this.shots = [];
    this.wave = 0;
    this.kos = 0;
    this.waveDelay = 0.4;
    this.hitstop = 0;
    this.slowmo = 0;
    this.state = "play";
    this.emit("reset");
  }
  spawn(id, overrides, point) {
    const e = createEnemy(id, this.player.pose, overrides, point);
    this.enemies.push(e);
    return e;
  }
  removeEnemy(e) {
    const index = this.enemies.indexOf(e);
    if (index < 0) return;
    e.destroy();
    this.enemies.splice(index, 1);
  }
  charge(amount) {
    this.player.energy = Math.min(
      playerStats.energyMax,
      this.player.energy + amount,
    );
  }
  tick(dt, movement, held) {
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return false;
    }
    if (this.state !== "play") return true;
    this.slowmo -= dt;
    const enemyDt = this.slowmo > 0 ? dt * 0.3 : dt;
    updatePlayer(this, dt, movement, held);
    if (!this.enemies.length) {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) {
        const { title, groups } = encounter(++this.wave);
        for (const [id, count] of groups)
          for (let i = 0; i < count; i++) this.spawn(id);
        this.emit("banner", title);
        this.waveDelay = 1.4;
      }
    }
    for (const enemy of this.enemies) enemy.update(this, enemyDt);
    for (const shot of this.shots)
      if (!shot.destroyed) shot.update(this, enemyDt);
    this.shots = this.shots.filter((s) => !s.destroyed);
    return true;
  }
}
