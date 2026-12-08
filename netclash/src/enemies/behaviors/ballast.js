// Boss: a walking diving bell that fights with its anchor and breaks the floor.
// walk -> aim (turns) -> commit (locked) -> strike -> recover -> walk
import { EnemyBrain } from "./EnemyBrain.js";
import { sector, circle, overlaps, shotPath } from "../../combat/geometry.js";
import { strikePlayer } from "../../combat/attack.js";
import { applyDamage } from "../../combat/damage.js";
import { Projectile } from "../../combat/Projectile.js";
import { GroundWave, groundPath } from "../../combat/GroundWave.js";

export const ATTACKS = ["shockwave", "swing", "slam", "throw"];
export const ATTACK_NAMES = {
  shockwave: "Shockwave",
  swing: "Anchor Swing",
  slam: "Deep Slam",
  throw: "Anchor Throw",
};
// The phase each attack first appears in.
const UNLOCK = { shockwave: 1, swing: 1, slam: 2, throw: 3 };
const SHOT = { offset: 1.1 };

export class BallastBrain extends EnemyBrain {
  boss = true;
  restMode = "walk";
  attack = null; // id of the attack under way
  last = null;
  queued = null; // an attack requested by the lab
  target = null; // centre of a Deep Slam
  thrown = null; // the anchor while it is in flight
  phase = 1;
  clock = 0;
  used = {}; // when each attack was last started
  cooldowns = { shockwave: 0, swing: 0, slam: 0, throw: 0 };

  phaseOf(enemy) {
    const share = enemy.health.current / enemy.health.max,
      { two, three } = enemy.config.phases;
    return share < three ? 3 : share <= two ? 2 : 1;
  }
  cancel() {
    this.attack = this.target = null;
  }
  force(id) {
    this.queued = id;
  }
  winding() {
    return this.mode === "aim" || this.mode === "commit";
  }
  // The shape an attack would cover now; the warning and the damage share it.
  shape(enemy, game, id) {
    const spec = enemy.config[id];
    if (id === "swing") return { area: sector(spec.range, spec.arc) };
    if (id === "slam")
      return {
        area: circle(spec.radius),
        origin: this.target ?? { ...game.player.pose },
      };
    const shot = {
      ...SHOT,
      speed: spec.speed,
      lifetime: spec.range / spec.speed,
      hitRadius: spec.halfWidth,
    };
    return {
      area:
        id === "shockwave"
          ? groundPath(enemy.pose, shot, game.arena)
          : shotPath(enemy.pose, shot, game.arena),
    };
  }
  telegraph(enemy, game) {
    if (!this.winding()) return null;
    const spec = enemy.config[this.attack],
      left =
        this.remaining +
        (this.mode === "aim" ? spec.windup - Math.min(spec.aim, spec.windup) : 0);
    return {
      ...this.shape(enemy, game, this.attack),
      fill: 1 - left / spec.windup,
    };
  }
  debugAreas(enemy, game) {
    if (this.winding())
      return [{ ...this.shape(enemy, game, this.attack), live: true }];
    return [
      { area: circle(enemy.config.meleeRange) },
      { area: sector(enemy.config.swing.range, enemy.config.swing.arc) },
    ];
  }
  update(enemy, game, dt) {
    const phase = this.phaseOf(enemy);
    if (phase !== this.phase) {
      if (phase > this.phase) {
        game.emit("banner", "PHASE " + phase);
        game.emit("shake", 0.3);
        game.emit("sound", 70, 0.6, "sawtooth", 0.1, 3);
      }
      this.phase = phase;
    }
    this.clock += dt;
    for (const id of ATTACKS) this.cooldowns[id] -= dt;
    super.update(enemy, game, dt);
  }
  // Which attack to start now, or null to keep walking.
  choose(enemy, game, distance) {
    const { config } = enemy;
    const usable = (id) =>
      this.phase >= UNLOCK[id] &&
      this.cooldowns[id] <= 0 &&
      (id === "swing"
        ? distance <= config.meleeRange
        : id === "slam"
          ? distance <= config.slam.reach
          : distance > config.meleeRange &&
            (id !== "shockwave" || this.shape(enemy, game, id).area.length > 1));
    const ready = ATTACKS.filter(usable);
    // Close in, the swing comes first; otherwise the longest-unused attack.
    const fresh = ready.filter((id) => id !== this.last);
    const pool = fresh.length ? fresh : ready;
    if (pool.includes("swing")) return "swing";
    return (
      pool.sort((a, b) => (this.used[a] ?? -1) - (this.used[b] ?? -1))[0] ?? null
    );
  }
  begin(enemy, game, id) {
    const spec = enemy.config[id],
      dx = game.player.pose.x - enemy.pose.x,
      dz = game.player.pose.z - enemy.pose.z;
    this.attack = id;
    this.used[id] = this.clock;
    enemy.pose.a = Math.atan2(dx, dz);
    this.target = id === "slam" ? { ...game.player.pose, a: 0 } : null;
    const aim = Math.min(spec.aim, spec.windup);
    if (aim > 0) this.enter("aim", aim);
    else this.enter("commit", spec.windup);
    const [freq, wave] = {
      shockwave: [180, "square"],
      swing: [420, "square"],
      slam: [110, "sawtooth"],
      throw: [320, "triangle"],
    }[id];
    game.emit("sound", freq, 0.2, wave, 0.07, 1.8);
  }
  step(enemy, game, dt, to) {
    const { config, pose } = enemy;
    if (this.queued) {
      const id = this.queued;
      this.queued = null;
      this.cancel();
      this.begin(enemy, game, id);
      return;
    }
    if (this.mode === "walk") {
      pose.a = to.angle;
      const id =
        config.autoAttack && this.remaining <= 0
          ? this.choose(enemy, game, to.distance)
          : null;
      if (id) this.begin(enemy, game, id);
      else if (to.distance > config.stopDistance)
        enemy.locomotion.steer(
          enemy,
          to.dx,
          to.dz,
          to.distance,
          1,
          game.arena,
          game.tuning.player.speed * config.speedRatio,
        );
      return;
    }
    // Planted from the first frame of the windup to the end of recovery.
    enemy.motion.vx = enemy.motion.vz = 0;
    if (this.mode === "aim") {
      pose.a = to.angle;
      const spec = config[this.attack];
      if (this.remaining <= 0)
        this.enter("commit", spec.windup - Math.min(spec.aim, spec.windup));
    } else if (this.mode === "commit") {
      if (this.remaining <= 0) this.strike(enemy, game);
    } else if (this.mode === "recover" && this.remaining <= 0) {
      this.attack = this.target = null;
      this.rest(enemy);
    }
  }
  strike(enemy, game) {
    const id = this.attack,
      spec = enemy.config[id],
      hit = { damage: spec.damage, knockback: spec.knockback },
      shape = this.shape(enemy, game, id);
    if (id === "swing") {
      strikePlayer(game, enemy, shape.area, hit);
      game.emit("slash", enemy.pose, shape.area, 0xffb35c, 0.5, 0.3);
      game.emit("shake", 0.25);
      game.emit("sound", 120, 0.25, "sawtooth", 0.1, 0.4);
    } else if (id === "slam") {
      const p = game.player;
      if (overlaps(shape.area, shape.origin, p.pose, p.collider.radius))
        applyDamage(game, p, shape.origin, hit);
      for (const cell of game.arena.terrain?.crack(
        shape.origin,
        spec.radius,
        Math.round(spec.cells),
        Math.round(enemy.config.maxDamagedCells),
      ) ?? [])
        game.emit("particles", cell, 0xffa14a, 4);
      game.emit("slash", shape.origin, sector(spec.radius, Math.PI), 0xffb35c, 0.1, 0.35);
      game.emit("shake", 0.45);
      game.emit("sound", 60, 0.5, "sawtooth", 0.13, 0.5);
    } else {
      const attack = {
        ...hit,
        speed: spec.speed,
        hitRadius: spec.halfWidth,
        bodyHit: true,
      };
      const ground = id === "shockwave";
      const shot = new (ground ? GroundWave : Projectile)(shape.area, attack, {
        owner: enemy,
      });
      shot.look = ground
        ? { wave: true, width: spec.halfWidth * 2, color: 0xffa14a }
        : { anchor: true };
      shot.height = ground ? 0.2 : 1.1;
      if (!ground) this.thrown = shot;
      if (shape.area.length > 0) game.shots.push(shot);
      game.emit("shake", ground ? 0.3 : 0.15);
      game.emit("sound", ground ? 80 : 240, 0.3, "square", 0.1, ground ? 0.6 : 2);
    }
    this.last = id;
    this.cooldowns[id] = spec.cooldown;
    this.enter(
      "recover",
      spec.recovery * (this.phase === 3 ? enemy.config.phase3Recovery : 1),
    );
  }
  onDeath(enemy, game) {
    // Nothing it has already thrown can hit after it falls.
    for (const shot of game.shots) if (shot.owner === enemy) shot.destroy();
    game.emit("particles", enemy.pose, enemy.config.color, 40);
    game.emit("shake", 0.5);
    game.emit("banner", "BOSS DEFEATED", 2.5);
    game.emit("sound", 90, 0.9, "sawtooth", 0.12, 0.3);
  }
}
export const createBehavior = () => new BallastBrain();
