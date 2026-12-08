import { createPlayer, updatePlayer } from "../player/controller.js";
import { createChipState, refillChips } from "../player/chips.js";
import { createEnemy } from "../enemies/registry.js";
import { encounter, stagger } from "../config/encounters.js";
import { createTuning } from "../config/tuning.js";
import { createArena } from "../world/arena.js";
import { createLabState } from "../lab/settings.js";
export class Game {
  constructor(emit = () => {}) {
    this.emit = emit;
    this.playerDamage = true;
    this.labState = createLabState();
    this.reset();
    this.state = "menu";
  }
  // `mode` is "survival" (the original rules) or "lab". Lab values never carry
  // into survival: each survival reset takes a fresh default copy.
  reset(mode = this.mode ?? "survival") {
    for (const e of [...(this.enemies ?? []), ...(this.shots ?? [])])
      e.destroy();
    this.player?.destroy();
    this.mode = mode;
    this.lab = mode === "lab" ? this.labState : null;
    this.tuning = this.lab ? this.lab.tuning : createTuning();
    // A new arena each time, so damaged ground never carries over.
    this.arena = this.lab
      ? createArena(this.lab.width, this.lab.depth)
      : createArena();
    this.player = createPlayer(this.tuning.player);
    // The arranged queue survives resets and mode changes, refilled each time.
    this.chips ??= createChipState();
    refillChips(this);
    this.paused = false;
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
    const e = createEnemy(
      id,
      this.player.pose,
      overrides,
      point,
      this.arena,
      this.tuning.enemies[id],
      this.enemies,
    );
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
      this.tuning.player.energyMax,
      this.player.energy + amount,
    );
  }
  tick(dt, movement, held, shooting, chipHeld) {
    if (this.paused) return false;
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return false;
    }
    if (this.state !== "play") return true;
    this.slowmo -= dt;
    const enemyDt = this.slowmo > 0 ? dt * 0.3 : dt;
    updatePlayer(this, dt, movement, held, shooting, chipHeld);
    for (const cell of this.arena.terrain?.update(this.player.pose) ?? []) {
      this.emit("particles", cell, 0x6d7890, 14);
      this.emit("shake", 0.12);
      this.emit("sound", 95, 0.3, "triangle", 0.09, 0.35);
    }
    if (!this.lab && !this.enemies.length) {
      this.waveDelay -= dt;
      if (this.waveDelay <= 0) {
        const { title, groups } = encounter(++this.wave);
        let order = 0;
        for (const [id, count] of groups)
          for (let i = 0; i < count; i++)
            this.spawn(id).brain.delay = order++ * stagger;
        this.emit("banner", title);
        this.waveDelay = 1.4;
      }
    }
    for (const enemy of this.enemies) {
      // Paused AI keeps physics and knockback; spawn-in still completes.
      const frozen = this.lab?.aiPaused && enemy.brain.mode !== "spawn";
      enemy.update(this, enemyDt, frozen ? "brain" : undefined);
    }
    for (const shot of this.shots)
      if (!shot.destroyed) shot.update(this, enemyDt);
    this.shots = this.shots.filter((s) => !s.destroyed);
    return true;
  }
}
