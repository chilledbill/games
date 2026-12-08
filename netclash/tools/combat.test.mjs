import test from "node:test";
import assert from "node:assert/strict";
import { Entity } from "../src/entities/Entity.js";
import { Game } from "../src/core/Game.js";
import { act } from "../src/player/controller.js";
import { applyDamage } from "../src/combat/damage.js";
import {
  contains,
  enemyArea,
  overlaps,
} from "../src/combat/geometry.js";
import { release } from "../src/combat/attack.js";
import {
  registry,
  configureEnemy,
  retired,
} from "../src/enemies/registry.js";
import { encounter, presets } from "../src/config/encounters.js";
import { collide } from "../src/world/arena.js";
import { advance } from "../src/core/advance.js";
import {
  MAX_ENEMIES,
  spawnEnemies,
  clearEncounter,
  resetEncounter,
  restoreHealth,
  resizeArena,
  applyTuning,
  resetDefaults,
  summonWave,
  loadPreset,
} from "../src/lab/actions.js";
import { allParams } from "../src/lab/params.js";
import { exportConfig, importConfig } from "../src/lab/configFile.js";
import { chipRegistry, defaultLoadout } from "../src/config/chips.js";
import {
  setQueue,
  refillChips,
  cancelChip,
} from "../src/player/chips.js";

// The generic Chaser, Shooter and Brute are RETIRED. They are registered here
// only so the shared-system regressions written against them keep running.
for (const def of retired) registry.set(def.id, def);

const idle = { x: 0, z: 0, len: 0 };
function arena() {
  const g = new Game();
  g.reset();
  g.waveDelay = Infinity;
  return g;
}
function ready(game, id, point = { x: 0, z: 1 }, overrides = {}) {
  const e = game.spawn(id, overrides, point);
  e.brain.enter("chase", 0);
  return e;
}
function frames(g, total, held = false) {
  for (let i = 0; i < total; i++) g.tick(1 / 60, idle, held);
}
test("components initialize once, update in order, and tear down in reverse", () => {
  const e = new Entity(),
    log = [];
  for (const name of ["a", "b"])
    e.attach(name, {
      init: (owner) => {
        assert.equal(owner, e);
        log.push("+" + name);
      },
      update: () => log.push(name),
      destroy: () => log.push("-" + name),
    });
  e.update({}, 0.1);
  e.destroy();
  e.destroy();
  e.update({}, 0.1);
  assert.deepEqual(log, ["+a", "+b", "a", "b", "-b", "-a"]);
});
test("registry variants have independent configuration, state and live tuning", () => {
  const g = arena(),
    template = registry.get("chaser");
  registry.set("test-variant", { ...template, id: "test-variant" });
  try {
    const e = ready(g, "test-variant", undefined, {
      attack: { windup: 2 },
      hp: 80,
    });
    const original = ready(g, "chaser");
    assert.notEqual(e.brain, original.brain);
    e.health.damage(20);
    e.brain.enter("windup", 1);
    configureEnemy(e, { hp: 40, radius: 0.8, attack: { range: 4, windup: 1 } });
    assert.equal(e.health.current, 30);
    assert.equal(e.collider.radius, 0.8);
    assert.equal(e.brain.remaining, 0.5);
    assert.equal(e.config.attack.damage, 10);
    assert.equal(original.config.attack.range, 1.7);
    assert.deepEqual(JSON.parse(JSON.stringify(e.config)), e.config);
  } finally {
    registry.delete("test-variant");
  }
});
test("spawn immunity, interruptible melee, brute resistance, KO heal and reset", () => {
  const g = arena(),
    e = g.spawn("chaser", {}, { x: 0, z: 1 }),
    p = g.player;
  const attack = { damage: 12, knockback: 5 };
  assert.equal(applyDamage(g, e, p.pose, attack, true), false);
  frames(g, 56);
  e.brain.enter("windup", 0.3);
  applyDamage(g, e, p.pose, attack, true);
  assert.equal(e.health.current, 28);
  assert.equal(e.brain.mode, "stun");
  assert.equal(p.energy, 5.4);
  const brute = ready(g, "brute");
  brute.brain.enter("windup", 0.3);
  applyDamage(g, brute, p.pose, attack);
  assert.equal(brute.brain.mode, "windup");
  assert.equal(brute.motion.vz, 1);
  p.health.damage(10);
  applyDamage(g, e, p.pose, { damage: 100 });
  assert.equal(g.kos, 1);
  assert.equal(p.health.current, 93);
  assert.ok(e.destroyed);
  g.removeEnemy(e);
  assert.ok(g.enemies.includes(brute));
  g.reset();
  assert.ok(brute.destroyed && p.destroyed);
  assert.equal(g.player.health.current, 100);
});
test("sword combo deals 12, 14 and 28 through the shared area attack", () => {
  const g = arena(),
    e = ready(
      g,
      "brute",
      { x: 0, z: 1 },
      { speed: 0, knockbackScale: 0, attack: { windup: 100 } },
    );
  const hits = [];
  for (let i = 0; i < 150 && hits.length < 3; i++) {
    const previous = e.health.current;
    g.tick(1 / 60, idle, true);
    if (previous !== e.health.current) hits.push(previous - e.health.current);
  }
  assert.deepEqual(hits, [12, 14, 28]);
  assert.equal(g.player.combo, 3);
});
test("dash cooldown, perfect dodge, slow motion and damage gates", () => {
  const g = arena(),
    p = g.player,
    e = ready(g, "chaser", { x: 0, z: 6 });
  act(g, "dash", { x: 1, z: 0, len: 1 });
  const originalTime = p.dashT;
  g.tick(0.01, idle, false);
  act(g, "dash", idle);
  assert.ok(p.dashT < originalTime);
  assert.ok(p.pose.x > 0);
  for (let i = 0; i < 2; i++)
    assert.equal(applyDamage(g, p, e.pose, { damage: 10 }), false);
  assert.equal(p.energy, 20);
  assert.equal(p.health.current, 100);
  assert.equal(g.slowmo, 0.8);
  const time = e.brain.remaining;
  g.tick(0.01, idle, false);
  assert.ok(Math.abs(e.brain.remaining - time + 0.003) < 1e-8);
  p.inv = 0;
  g.playerDamage = false;
  assert.equal(applyDamage(g, p, e.pose, { damage: 110 }), false);
  g.playerDamage = true;
  applyDamage(g, p, e.pose, { damage: 110 });
  assert.equal(g.state, "over");
});
test("enemy windups fire on time, lock direction, then recover", () => {
  for (const id of ["chaser", "shooter", "brute"]) {
    const g = arena(),
      e = ready(g, id, { x: 0, z: 1 });
    e.update(g, 0.01);
    assert.equal(e.brain.mode, "windup");
    assert.equal(e.brain.remaining, e.config.attack.windup);
    g.player.pose.x = 1;
    e.update(g, 0.1);
    if (id === "shooter") assert.notEqual(e.pose.a, Math.PI);
    else assert.equal(e.pose.a, Math.PI);
    const locked = e.pose.a;
    e.brain.remaining = 0.2;
    g.player.pose.x = -1;
    e.update(g, 0.1);
    assert.equal(e.pose.a, locked);
    e.update(g, 0.101);
    assert.equal(e.brain.mode, "recover");
    if (id === "shooter") assert.equal(g.shots.length, 1);
    else assert.equal(g.player.health.current, 100 - e.config.attack.damage);
    e.update(g, e.config.attack.recovery);
    assert.equal(e.brain.mode, "chase");
  }
});
test("melee warning boundaries match hit resolution", () => {
  for (const [distance, angle] of [
    [1.99, 0],
    [2.01, 0],
    [1, 0.94],
    [1, 0.96],
  ]) {
    const g = arena(),
      e = ready(g, "chaser", { x: 0, z: 0 });
    g.player.pose.x = Math.sin(angle) * distance;
    g.player.pose.z = Math.cos(angle) * distance;
    const inside = contains(enemyArea(e), e.pose, g.player.pose);
    release(g, e);
    assert.equal(inside, distance < 2 && angle <= 0.95);
    assert.equal(g.player.health.current < 100, inside);
  }
});
test("projectile path clips at pillars and sweeps its collision radius", () => {
  const g = arena(),
    e = ready(g, "shooter", { x: 5, z: 0 });
  let path = enemyArea(e);
  assert.ok(Math.abs(path.length - (5 - 0.85 - 0.7)) < 1e-8);
  g.player.pose.x = 5;
  g.player.pose.z = 6;
  release(g, e);
  g.shots[0].update(g, 1);
  assert.ok(g.shots[0].destroyed);
  assert.equal(g.player.health.current, 100);
  e.pose.x = 0;
  g.player.pose.x = 0.59;
  g.player.pose.z = 3;
  path = enemyArea(e);
  assert.equal(path.length, 12 - 0.7);
  release(g, e);
  g.shots[1].update(g, 1);
  assert.equal(g.player.health.current, 91);
});
test("burst requires full energy, clears projectiles and respects collider reach", () => {
  const g = arena(),
    near = ready(g, "brute", { x: 0, z: 5.89 }),
    far = ready(g, "shooter", { x: 0, z: 5.46 });
  release(g, far);
  act(g, "burst", idle);
  assert.equal(near.health.current, 190);
  assert.ok(!g.shots[0].destroyed);
  g.charge(100);
  act(g, "burst", idle);
  assert.equal(g.player.energy, 0);
  assert.equal(near.health.current, 135);
  assert.equal(far.health.current, 30);
  assert.ok(g.shots[0].destroyed);
  assert.equal(g.player.inv, 0.5);
});
test("arena collisions and wave composition retain prototype dimensions and counts", () => {
  const g = arena(),
    pose = { x: 5, z: 4.9 };
  collide(pose, 0.4);
  assert.equal(pose.z, 3.75);
  pose.x = 20;
  collide(pose, 0.4);
  assert.equal(pose.x, 11.5);
  g.waveDelay = 0;
  frames(g, 1);
  assert.deepEqual(
    g.enemies.map((e) => e.type),
    ["mettaur"],
  );
  assert.deepEqual(encounter(4).groups, [
    ["mettaur", 1],
    ["canodumb", 1],
  ]);
  assert.deepEqual(encounter(7).groups, [
    ["mettaur", 1],
    ["canodumb", 1],
    ["swordy", 1],
  ]);
});

// Combat laboratory
function lab() {
  const g = new Game();
  g.reset("lab");
  return g;
}
test("lab never starts waves; spawn, reset, clear and restore", () => {
  const g = lab();
  frames(g, 300);
  assert.equal(g.enemies.length, 0);
  assert.equal(spawnEnemies(g, "chaser", 3), 3);
  spawnEnemies(g, "shooter", 1);
  const start = g.enemies.map((e) => [e.type, e.pose.x, e.pose.z]);
  frames(g, 200);
  g.player.health.damage(500);
  g.state = "over";
  restoreHealth(g);
  assert.equal(g.state, "play");
  assert.equal(g.player.health.current, 100);
  resetEncounter(g);
  assert.deepEqual(
    g.enemies.map((e) => [e.type, e.pose.x, e.pose.z]),
    start,
  );
  release(g, g.enemies[3]);
  clearEncounter(g);
  assert.deepEqual([g.enemies.length, g.shots.length], [0, 0]);
  assert.equal(spawnEnemies(g, "brute", 99), MAX_ENEMIES);
});
test("invulnerability blocks damage but keeps the perfect dash", () => {
  const g = lab(),
    e = ready(g, "chaser");
  g.lab.invulnerable = true;
  assert.equal(applyDamage(g, g.player, e.pose, { damage: 50 }), false);
  assert.equal(g.player.health.current, 100);
  act(g, "dash", idle);
  applyDamage(g, g.player, e.pose, { damage: 50 });
  assert.equal(g.player.energy, 20);
  g.reset("survival");
  assert.equal(applyDamage(g, g.player, e.pose, { damage: 5 }), true);
});
test("paused AI freezes decisions but not spawn-in or knockback", () => {
  const g = lab(),
    e = g.spawn("chaser", {}, { x: 0, z: 3 });
  g.lab.aiPaused = true;
  frames(g, 60);
  assert.equal(e.brain.mode, "chase");
  const { x, z } = e.pose,
    timer = e.brain.remaining;
  frames(g, 60);
  assert.deepEqual([e.pose.x, e.pose.z, e.brain.remaining], [x, z, timer]);
  applyDamage(g, e, g.player.pose, { damage: 1, knockback: 5 });
  frames(g, 10);
  assert.ok(e.pose.z > z);
  assert.equal(g.shots.length, 0);
});
test("simulation speed scales time in stable steps", () => {
  for (const speed of [0.25, 1, 2]) {
    const g = lab(),
      e = g.spawn("chaser", {}, { x: 0, z: 6 });
    g.lab.speed = speed;
    advance(g, 1 / 60, idle, false);
    assert.ok(Math.abs(0.9 - e.brain.remaining - speed / 60) < 1e-9);
  }
});
test("arena size drives collisions, shot paths and survives reset", () => {
  const g = lab(),
    e = ready(g, "shooter", { x: 0, z: 1 });
  resizeArena(g, 14, 30);
  const pose = { x: 50, z: 50 };
  collide(pose, 0.4, g.arena);
  assert.deepEqual(pose, { x: 6.5, z: 14.5 });
  e.pose.a = Math.PI / 2;
  assert.ok(Math.abs(enemyArea(e, g.arena).length - (7 - 0.7)) < 1e-8);
  resetEncounter(g);
  assert.deepEqual([g.arena.halfX, g.arena.halfZ], [7, 15]);
});
test("tuning applies live and never reaches survival", () => {
  const g = lab(),
    e = ready(g, "chaser");
  const set = (key, value) => {
    allParams(g.lab.tuning)
      .find((p) => p.key === key)
      .set(g.lab.tuning, value);
    applyTuning(g);
  };
  set("sword.hit1.damage", 33);
  set("enemies.chaser.knockbackResistance", 1);
  set("enemies.chaser.hitstun", 1.5);
  set("enemies.chaser.cooldown", 2);
  set("enemies.chaser.health", 400);
  frames(g, 12, true);
  assert.equal(e.health.current, 367);
  assert.deepEqual([e.motion.vx, e.motion.vz], [0, 0]);
  assert.equal(e.brain.mode, "stun");
  assert.ok(e.brain.remaining > 1.2);
  frames(g, 100);
  assert.equal(e.brain.mode, "chase");
  assert.ok(e.brain.remaining > 1.5);
  g.reset("survival");
  assert.equal(g.tuning.combo[0].damage, 12);
  assert.equal(ready(g, "chaser").health.max, 40);
  assert.equal(registry.get("chaser").config.hp, 40);
});
test("targeting assist can be disabled or narrowed", () => {
  for (const [assist, cone, turns] of [
    [true, Math.PI, true],
    [false, Math.PI, false],
    [true, 0.2, false],
  ]) {
    const g = lab();
    ready(g, "chaser", { x: 2, z: 0 });
    g.player.pose.a = 0;
    Object.assign(g.tuning.sword, { assist, assistAngle: cone });
    act(g, "atk", idle);
    frames(g, 1);
    assert.equal(Math.abs(g.player.pose.a - Math.PI / 2) < 1e-6, turns);
  }
});
test("configuration round-trips, clamps bad values and rejects junk", () => {
  const g = lab();
  const initial = exportConfig(g.lab);
  const data = JSON.parse(initial);
  assert.equal(data.sword.hit1.angleDeg > 120, true);
  data.dash.cooldown = 1.25;
  data.enemies.brute.health = 1e9;
  data.player.moveSpeed = "fast";
  data.arena.width = 18;
  ready(g, "brute");
  const result = importConfig(g, JSON.stringify(data));
  assert.equal(result.adjusted, 2);
  assert.equal(g.tuning.dash.cooldown, 1.25);
  assert.equal(g.tuning.player.speed, 5.6);
  assert.equal(g.enemies[0].health.max, 1000);
  assert.equal(g.arena.halfX, 9);
  const before = exportConfig(g.lab);
  for (const junk of ["{", "null", "[]", '{"format":"other"}'])
    assert.throws(() => importConfig(g, junk));
  assert.equal(exportConfig(g.lab), before);
  resetDefaults(g);
  assert.equal(exportConfig(g.lab), initial);
  importConfig(g, initial);
  assert.equal(exportConfig(g.lab), initial);
});

// Blaster, factions and summoned waves
function range(point, overrides = {}) {
  const g = lab(),
    e = ready(g, "chaser", point, { speed: 0, ...overrides });
  g.lab.aiPaused = true;
  g.player.pose.a = 0;
  return [g, e];
}
const fire = (g, n, held = true) => {
  for (let i = 0; i < n; i++) g.tick(1 / 60, idle, false, held);
};
test("blaster respects fire rate, damage and range", () => {
  const [g, e] = range({ x: 0, z: 5 }, { hp: 100 });
  fire(g, 60);
  fire(g, 40, false);
  assert.equal(e.health.current, 100 - 4 * 3);
  e.pose.z = 8.5;
  fire(g, 1);
  fire(g, 60, false);
  assert.equal(e.health.current, 88);
});
test("a tap fires once, and the sword takes priority", () => {
  const [g] = range({ x: 8, z: 8 });
  act(g, "shot", idle);
  fire(g, 1, false);
  assert.equal(g.shots.length, 1);
  assert.equal(g.shots[0].faction, "player");
  fire(g, 30, false);
  act(g, "atk", idle);
  fire(g, 2);
  assert.equal(g.shots.length, 0);
});
test("aim assist bends only within its cone and never behind", () => {
  for (const [degrees, assist, hit] of [
    [10, true, true],
    [10, false, false],
    [40, true, false],
    [180, true, false],
  ]) {
    const a = (degrees * Math.PI) / 180;
    const [g, e] = range({ x: Math.sin(a) * 5, z: Math.cos(a) * 5 });
    g.tuning.blaster.assist = assist;
    fire(g, 1);
    fire(g, 40, false);
    assert.equal(e.health.current < 40, hit);
  }
});
test("blaster hits do not interrupt or charge energy unless enabled", () => {
  for (const interrupts of [false, true]) {
    const [g, e] = range({ x: 0, z: 3 });
    g.tuning.blaster.interrupts = interrupts;
    e.brain.enter("windup", 5);
    fire(g, 1);
    fire(g, 20, false);
    assert.equal(e.brain.mode, interrupts ? "stun" : "windup");
    assert.equal(g.player.energy, 0);
  }
});
test("movement slows only while firing", () => {
  for (const [multiplier, held] of [
    [0.5, true],
    [0, true],
    [0.5, false],
  ]) {
    const g = lab();
    g.tuning.blaster.moveMultiplier = multiplier;
    g.tick(0.02, { x: 0, z: 1, len: 1 }, false, held);
    const expected = 5.6 * 0.02 * (held ? multiplier : 1);
    assert.ok(Math.abs(g.player.pose.z - expected) < 1e-9);
  }
});
test("shots stop on the first enemy; friendly fire is opt-in", () => {
  const [g, near] = range({ x: 0, z: 3 }),
    far = ready(g, "chaser", { x: 0, z: 5 }, { speed: 0 });
  fire(g, 1);
  fire(g, 40, false);
  assert.deepEqual([near.health.current, far.health.current], [37, 40]);
  for (const friendly of [false, true]) {
    const h = lab(),
      shooter = ready(h, "shooter", { x: 0, z: 6 }),
      ally = ready(h, "chaser", { x: 0, z: 3 });
    h.tuning.rules.friendlyFire = friendly;
    shooter.pose.a = Math.PI;
    release(h, shooter);
    h.shots[0].update(h, 1);
    assert.equal(ally.health.current, friendly ? 31 : 40);
    assert.equal(shooter.health.current, 30);
    assert.equal(h.player.health.current, friendly ? 100 : 91);
  }
});
test("summoned waves stack in order, and Clear starts over", () => {
  const g = lab();
  summonWave(g);
  assert.equal(g.enemies.length, 1);
  summonWave(g);
  assert.deepEqual(
    g.enemies.map((e) => e.type),
    ["mettaur", "canodumb"],
  );
  clearEncounter(g);
  summonWave(g);
  assert.equal(g.enemies.length, 1);
  for (let i = 0; i < 12; i++) summonWave(g);
  assert.equal(g.enemies.length, MAX_ENEMIES);
});

// First roster: Mettaur, Canodumb, Swordy
const DT = 1 / 60;
const D = 0.8; // player collision diameter
function duel(id, point = { x: 0, z: 6 }, overrides = {}) {
  const g = lab(),
    e = g.spawn(id, overrides, point);
  e.brain.rest(e);
  return [g, e];
}
// Advance only this enemy until it reaches a state.
function until(g, e, mode, limit = 900) {
  for (let i = 0; i < limit; i++) {
    if (e.brain.mode === mode) return i;
    e.update(g, DT);
  }
  assert.fail(`${e.type} never reached ${mode}, stuck in ${e.brain.mode}`);
}
const place = (g, x, z) => Object.assign(g.player.pose, { x, z });
const hp = (g) => g.player.health.current;

test("Mettaur: helmet immunity, exposed states and the cycle", () => {
  const [g, e] = duel("mettaur"),
    hit = () => applyDamage(g, e, g.player.pose, { damage: 5 });
  assert.equal(e.brain.mode, "helmeted");
  assert.equal(hit(), false);
  assert.equal(e.health.current, 40);
  for (const mode of ["warning", "recover", "hide"]) {
    until(g, e, mode);
    assert.equal(hit(), true, mode);
  }
  until(g, e, "helmeted");
  assert.equal(hit(), false);
  assert.equal(e.health.current, 25);
});
test("Mettaur: sword does nothing and shots stop on the helmet", () => {
  const [g, e] = duel("mettaur", { x: 0, z: 1.2 }, { attack: { cooldown: 60 } });
  e.brain.rest(e);
  frames(g, 40, true);
  assert.equal(e.health.current, 40);
  e.pose.z = 4;
  g.player.pose.z = 0;
  g.player.pose.a = 0;
  g.player.atk = null;
  frames(g, 40);
  fire(g, 1);
  fire(g, 20, false);
  assert.deepEqual([e.health.current, g.shots.length], [40, 0]);
});
test("Mettaur: one instant hit, with exact rectangle edges and locked aim", () => {
  // Half-width is one player diameter; the body radius is added at the edge.
  for (const [x, z, inside] of [
    [0, 0, true],
    [D + 0.39, 0, true],
    [D + 0.41, 0, false],
    [0, -11.9, true],
    [0.9, 6.2, true],
    [0.9, 6.5, false],
  ]) {
    const [g, e] = duel("mettaur");
    until(g, e, "warning");
    const locked = e.pose.a;
    place(g, x, z);
    until(g, e, "recover");
    assert.equal(e.pose.a, locked);
    assert.equal(hp(g), inside ? 90 : 100, `${x},${z}`);
    assert.equal(g.shots.length, 0);
    g.player.inv = 0;
    for (let i = 0; i < 30; i++) e.update(g, DT);
    assert.equal(hp(g), inside ? 90 : 100, "only once");
  }
});
test("Mettaur: faster variants through overrides", () => {
  const [g, e] = duel("mettaur", undefined, {
    attack: { windup: 0.35, recovery: 0.4 },
  });
  until(g, e, "warning");
  assert.equal(e.brain.remaining, 0.35);
  assert.equal(e.config.attack.damage, 10);
  assert.ok(until(g, e, "recover") <= 22);
  assert.equal(e.brain.remaining, 0.4);
});
test("Canodumb: the cursor accelerates and never jumps", () => {
  const [g, e] = duel("canodumb", { x: 0, z: 10 });
  place(g, 0, -10);
  until(g, e, "tracking");
  let previous = { ...e.brain.cursor };
  assert.deepEqual([previous.x, previous.z], [0, 10]);
  const steps = [];
  for (let i = 0; i < 60; i++) {
    e.update(g, DT);
    const c = e.brain.cursor;
    steps.push(Math.hypot(c.x - previous.x, c.z - previous.z));
    assert.ok(steps.at(-1) <= 8 * DT + 1e-9);
    previous = { ...c };
  }
  assert.ok(steps[0] < steps[20] && steps[20] < steps[50]);
  assert.deepEqual([e.pose.x, e.pose.z], [0, 10]);
});
test("Canodumb: contact locks direction, then fires after the delay", () => {
  const [g, e] = duel("canodumb");
  until(g, e, "locked");
  assert.equal(e.brain.remaining, 0.3);
  assert.equal(g.shots.length, 0);
  const locked = e.pose.a;
  place(g, 3, 0);
  const waited = until(g, e, "recover");
  assert.ok(waited >= 17 && waited <= 19);
  assert.equal(e.pose.a, locked);
  assert.equal(g.shots.length, 1);
  assert.equal(g.shots[0].pose.a, locked);
  assert.equal(e.brain.cursor, null);
  for (let i = 0; i < 60; i++) g.shots[0]?.update(g, DT);
  assert.equal(hp(g), 100, "stepping aside escapes");
  const [h, other] = duel("canodumb");
  until(h, other, "locked");
  until(h, other, "recover");
  for (let i = 0; i < 60; i++) h.shots[0].update(h, DT);
  assert.equal(hp(h), 80);
});
test("Canodumb: expiry cancels, and death cancels the pending shot", () => {
  const [g, e] = duel("canodumb", { x: 0, z: 10 }, { cursor: { maxSpeed: 1 } });
  place(g, 0, -10);
  until(g, e, "tracking");
  const ticks = until(g, e, "recover");
  assert.ok(ticks >= 149 && ticks <= 152, "2.5 s lifetime");
  assert.deepEqual([e.brain.cursor, g.shots.length], [null, 0]);
  until(g, e, "deploy");
  for (const mode of ["tracking", "locked"]) {
    const [h, target] = duel("canodumb");
    until(h, target, mode);
    assert.equal(applyDamage(h, target, h.player.pose, { damage: 999 }), true);
    assert.equal(target.brain.cursor, null);
    frames(h, 120);
    assert.deepEqual([h.enemies.length, h.shots.length, hp(h)], [0, 0, 100]);
  }
});
test("Swordy: outruns, dashes without damage and stops short", () => {
  const [g, e] = duel("swordy", { x: 0, z: -6 });
  place(g, 0, -1);
  g.arena = { halfX: 200, halfZ: 200, pillars: [] };
  const away = { x: 0, z: 1, len: 1 };
  let ticks = 0;
  while (e.brain.mode !== "dash") {
    g.tick(DT, away, false);
    assert.ok(++ticks < 300, "a runner is caught");
  }
  assert.ok(g.player.pose.z - e.pose.z <= 5 * D + 1e-9);
  const start = e.pose.z;
  g.tick(DT, away, false);
  assert.ok(Math.abs(e.pose.z - start - 3 * 5.6 * DT) < 1e-9);
  while (e.brain.mode === "dash") g.tick(DT, away, false);
  assert.equal(hp(g), 100);
  assert.ok(g.player.pose.z - e.pose.z >= 1.2 - 1e-9);
  const [h, other] = duel("swordy", { x: 0, z: 10 });
  place(h, 0, 0);
  other.update(h, 0.1);
  assert.ok(Math.abs(10 - other.pose.z - 1.2 * 5.6 * 0.1) < 1e-9);
});
function swing(x, z) {
  const [g, e] = duel("swordy", { x: 0, z: 0 }, { stopDistance: 2 });
  place(g, x, z);
  e.brain.remaining = 0;
  e.update(g, DT);
  assert.equal(e.brain.mode, "dash");
  e.update(g, DT);
  return [g, e];
}
test("Swordy: LongSword or WideSword by world X/Z, ties go wide", () => {
  for (const [x, z, choice] of [
    [0.2, 1.5, "long"],
    [-0.2, -1.5, "long"],
    [1.5, 0.2, "wide"],
    [-1.5, -0.2, "wide"],
    [1.1, 1.1, "wide"],
    [-1.1, 1.1, "wide"],
  ]) {
    const [, e] = swing(x, z);
    assert.equal(e.brain.mode, "raise");
    assert.equal(e.brain.choice, choice, `${x},${z}`);
  }
});
test("Swordy: aim follows while raising, then locks; both strikes escapable", () => {
  for (const [x, z, escape, choice] of [
    [0, 1.5, [1.5, 1.5], "long"],
    [1.5, 0, [3.2, 0], "wide"],
  ]) {
    const [g, e] = swing(x, z);
    until(g, e, "commit");
    assert.equal(e.brain.remaining, 0.45);
    const locked = e.pose.a;
    place(g, ...escape);
    until(g, e, "recover");
    assert.deepEqual([e.pose.a, e.brain.choice], [locked, choice]);
    assert.equal(hp(g), 100);
    const [h, other] = swing(x, z);
    until(h, other, "recover");
    assert.equal(hp(h), 85);
  }
});
test("Swordy: the committed area cannot be knocked or shoved away", () => {
  const [g, e] = swing(0, 1.5);
  until(g, e, "commit");
  applyDamage(g, e, g.player.pose, { damage: 1, knockback: 11 });
  place(g, e.pose.x, e.pose.z + 0.2);
  const { x, z } = e.pose;
  e.update(g, DT);
  assert.deepEqual([e.pose.x, e.pose.z], [x, z]);
});
test("warning shapes and damage agree at every sampled point", () => {
  const cases = [
    () => {
      const [g, e] = duel("mettaur", { x: 1, z: 3 });
      until(g, e, "warning");
      return [g, e];
    },
    ...[
      [0.3, 1.5],
      [1.5, 0.3],
    ].map((at) => () => {
      const [g, e] = swing(...at);
      until(g, e, "commit");
      return [g, e];
    }),
  ];
  for (const make of cases) {
    let hits = 0,
      misses = 0;
    for (let x = -5; x <= 5; x += 0.7)
      for (let z = -5; z <= 7; z += 0.7) {
        const [g, e] = make();
        // The player is pushed out of an enemy's body, so skip those points.
        if (Math.hypot(x - e.pose.x, z - e.pose.z) < 0.9) continue;
        const area = e.brain.telegraph(e, g).area;
        place(g, x, z);
        const warned = overlaps(area, e.pose, g.player.pose, 0.4);
        until(g, e, "recover");
        assert.equal(hp(g) < 100, warned, `${e.type} ${area.shape} ${x},${z}`);
        warned ? hits++ : misses++;
      }
    assert.ok(hits > 5 && misses > 5);
  }
  for (const [offset, inside] of [
    [0.74, true],
    [0.76, false],
  ]) {
    const [g, e] = duel("canodumb");
    until(g, e, "locked");
    place(g, offset, 2);
    until(g, e, "recover");
    for (let i = 0; i < 60; i++) g.shots[0]?.update(g, DT);
    assert.equal(hp(g) < 100, inside, "shot radius + body radius");
  }
});
test("roster instances are independent and retune live", () => {
  const g = lab(),
    a = g.spawn("swordy"),
    b = g.spawn("swordy");
  a.config.longSword.length = 99;
  assert.equal(b.config.longSword.length, 6);
  assert.equal(g.tuning.enemies.swordy.longSword.length, 6);
  const m = g.spawn("mettaur"),
    n = g.spawn("mettaur");
  m.brain.enter("warning", 0.35);
  assert.notEqual(m.brain, n.brain);
  assert.equal(n.brain.mode, "spawn");
  const set = (key, value) =>
    allParams(g.lab.tuning)
      .find((p) => p.key === key)
      .set(g.lab.tuning, value);
  set("enemies.mettaur.warning", 1.4);
  set("enemies.mettaur.width", 4);
  set("enemies.mettaur.immuneWarning", true);
  set("enemies.swordy.wideAngle", 90);
  applyTuning(g);
  assert.equal(m.brain.remaining, 0.7);
  assert.equal(m.brain.telegraph(m, g).area.halfWidth, 1.6);
  assert.equal(m.brain.immune(m), true);
  assert.ok(Math.abs(a.config.wideSword.arc - Math.PI / 4) < 1e-9);
  const json = exportConfig(g.lab);
  resetDefaults(g);
  assert.equal(g.tuning.enemies.mettaur.immunity.warning, false);
  importConfig(g, json);
  assert.equal(g.tuning.enemies.mettaur.immunity.warning, true);
});
test("every preset is repeatable", () => {
  assert.equal(presets.length, 11);
  const g = lab(),
    snapshot = () => g.enemies.map((e) => [e.type, e.pose.x, e.pose.z]);
  presets.forEach((preset, i) => {
    loadPreset(g, i);
    assert.deepEqual(
      g.enemies.map((e) => e.type),
      preset.enemies.map(([id]) => id),
    );
    const first = snapshot();
    frames(g, 200);
    resetEncounter(g);
    assert.deepEqual(snapshot(), first);
  });
});
test("retired enemies are absent from every playable spawn path", () => {
  const ids = retired.map((d) => d.id);
  for (const id of ids) registry.delete(id);
  try {
    const roster = ["mettaur", "canodumb", "swordy", "classicMettaur", "ballast"];
    assert.deepEqual([...registry.keys()], roster);
    const g = lab();
    for (const id of ids) {
      assert.throws(() => g.spawn(id));
      assert.equal(g.tuning.enemies[id], undefined);
    }
    for (let wave = 1; wave <= 60; wave++)
      for (const [id] of encounter(wave).groups)
        assert.ok(roster.includes(id) && id !== "ballast");
    for (const { enemies } of presets)
      for (const [id] of enemies) assert.ok(roster.includes(id));
    for (let i = 0; i < 12; i++) summonWave(g);
    assert.ok(g.enemies.every((e) => roster.includes(e.type)));
    const survival = new Game();
    survival.reset("survival");
    survival.playerDamage = false;
    for (let wave = 1; wave <= 12; wave++) {
      survival.waveDelay = 0;
      frames(survival, 1);
      assert.equal(survival.wave, wave);
      assert.ok(survival.enemies.every((e) => roster.includes(e.type)));
      for (const e of [...survival.enemies]) survival.removeEnemy(e);
    }
  } finally {
    for (const def of retired) registry.set(def.id, def);
  }
});
test("stationary enemies spawn on screen and never stacked", () => {
  for (let run = 0; run < 40; run++) {
    const g = lab();
    for (const id of ["mettaur", "canodumb", "mettaur", "canodumb"]) {
      const e = g.spawn(id),
        d = Math.hypot(e.pose.x, e.pose.z);
      assert.ok(d >= 6 && d <= 7.5, `${id} at ${d}`);
      for (const other of g.enemies.slice(0, -1))
        assert.ok(
          Math.hypot(e.pose.x - other.pose.x, e.pose.z - other.pose.z) >
            e.collider.radius + other.collider.radius,
        );
    }
  }
});

// Battle chips
function chipLab(...ids) {
  const g = lab();
  setQueue(g, ids);
  g.player.pose.a = 0;
  g.lab.aiPaused = true;
  return g;
}
// A tough, motionless target that has finished spawning.
function dummy(g, x, z, id = "canodumb", overrides = {}) {
  const e = g.spawn(id, { hp: 1000, ...overrides }, { x, z });
  e.brain.rest(e);
  return e;
}
const taken = (e) => e.health.max - e.health.current;
function run(g, ticks = 90, held = false, mv = idle) {
  for (let i = 0; i < ticks; i++) g.tick(DT, mv, false, false, held);
}
function useChip(g, ticks = 90) {
  act(g, "chip", idle);
  run(g, ticks);
}
const left = { x: 1, z: 0, len: 1 };

test("eight chips carry the original BN6 damage values", () => {
  const damage = Object.fromEntries(
    [...chipRegistry].map(([id, c]) => [id, c.config.damage]),
  );
  assert.deepEqual(damage, {
    cannon: 40,
    sword: 80,
    widesword: 80,
    longsword: 80,
    minibomb: 50,
    airshot: 20,
    vulcan1: 10,
    spreader1: 30,
  });
  assert.equal(chipRegistry.get("vulcan1").config.shots, 3);
  assert.deepEqual([...new Game().chips.queue].sort(), [...chipRegistry.keys()].sort());
});
test("every chip lands its damage exactly once, and is consumed", () => {
  for (const [id, total, distance] of [
    ["cannon", 40, 6],
    ["sword", 80, 1.8],
    ["widesword", 80, 1.8],
    ["longsword", 80, 3.8],
    ["minibomb", 50, 4.5],
    ["airshot", 20, 3.5],
    ["vulcan1", 30, 5],
    ["spreader1", 30, 5],
  ]) {
    const g = chipLab(id),
      e = dummy(g, 0, distance);
    useChip(g);
    assert.equal(taken(e), total, id);
    assert.deepEqual(g.chips.queue, [], id);
    assert.equal(g.player.chip, null, id);
    assert.equal(g.shots.length, 0, id);
    assert.equal(hp(g), 100, id);
  }
});
test("Vulcan1 is three separate projectiles with limited turning", () => {
  const g = chipLab("vulcan1");
  act(g, "chip", idle);
  const angles = [];
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    g.tick(DT, i ? left : idle, false, false, false);
    for (const s of g.shots)
      if (!seen.has(s)) {
        seen.add(s);
        angles.push(s.pose.a);
      }
  }
  assert.equal(seen.size, 3);
  assert.ok(angles[2] > angles[0]);
  assert.ok(angles[2] - angles[0] <= 1.5 * 0.25);
});
test("sword chip shapes differ in reach and width, and miss behind", () => {
  const hits = (id, x, z) => {
    const g = chipLab(id);
    g.tuning.chips[id].assist = 0;
    const e = dummy(g, x, z);
    useChip(g, 40);
    return taken(e) > 0;
  };
  assert.equal(hits("sword", 0, 2.6), true);
  assert.equal(hits("sword", 0, 3.5), false);
  assert.equal(hits("longsword", 0, 3.5), true);
  assert.equal(hits("longsword", 2, 1), false);
  assert.equal(hits("widesword", 2, 1), true);
  assert.equal(hits("sword", 2.2, 0.6), false);
  for (const id of ["sword", "widesword", "longsword"])
    assert.equal(hits(id, 0, -1.8), false, id);
});
test("Spreader1 splashes the same damage without doubling the direct hit", () => {
  const g = chipLab("spreader1"),
    direct = dummy(g, 0, 5),
    near = dummy(g, 1.8, 5.5),
    far = dummy(g, 6, 5);
  useChip(g);
  assert.deepEqual([taken(direct), taken(near), taken(far)], [30, 30, 0]);
});
test("AirShot pushes Swordy; a helmet blocks chips", () => {
  const g = chipLab("airshot"),
    e = dummy(g, 0, 3, "swordy");
  useChip(g);
  assert.ok(e.pose.z > 3.6, String(e.pose.z));
  for (const id of ["cannon", "longsword", "minibomb", "spreader1"]) {
    const h = chipLab(id),
      m = dummy(h, 0, id === "longsword" ? 3 : 4.5, "mettaur");
    useChip(h);
    assert.equal(taken(m), 0, id);
    assert.deepEqual(h.chips.queue, [], "a blocked chip is still used");
  }
});
test("chips are used in the arranged order, then run out and refill", () => {
  const g = chipLab("sword", "cannon", "sword");
  useChip(g);
  assert.deepEqual(g.chips.queue, ["cannon", "sword"]);
  useChip(g);
  assert.deepEqual(g.chips.queue, ["sword"]);
  useChip(g);
  useChip(g);
  assert.deepEqual([g.chips.queue.length, g.shots.length], [0, 0]);
  refillChips(g);
  assert.deepEqual(g.chips.queue, ["sword", "cannon", "sword"]);
  useChip(g);
  resetEncounter(g);
  assert.deepEqual(g.chips.queue, ["sword", "cannon", "sword"]);
  g.reset("survival");
  assert.deepEqual(g.chips.queue, ["sword", "cannon", "sword"]);
  setQueue(g, ["cannon", "nonsense", "cannon"]);
  assert.deepEqual(g.chips.queue, ["cannon", "cannon"]);
});
test("a chip cancelled before it fires is kept", () => {
  const g = chipLab("cannon");
  act(g, "chip", idle);
  run(g, 5);
  assert.ok(g.player.chip);
  act(g, "dash", idle);
  run(g, 60);
  assert.deepEqual(g.chips.queue, ["cannon"]);
  assert.equal(g.shots.length, 0);
  act(g, "chip", idle);
  run(g, 5);
  cancelChip(g);
  run(g, 60);
  assert.deepEqual(g.chips.queue, ["cannon"]);
});
test("chips block the sword and blaster while in use, and plant the player", () => {
  const g = chipLab("cannon");
  act(g, "chip", idle);
  g.tick(DT, left, true, true, false);
  for (let i = 0; i < 10; i++) g.tick(DT, left, true, true, false);
  assert.deepEqual([g.player.pose.x, g.player.atk, g.shots.length], [0, null, 0]);
});
test("MiniBomb: a tap throws straight ahead", () => {
  const g = chipLab("minibomb");
  act(g, "chip", idle);
  run(g, 12);
  assert.equal(g.shots.length, 1);
  const { target } = g.shots[0].flight;
  assert.ok(Math.abs(target.x) < 1e-9 && Math.abs(target.z - 4.5) < 1e-9);
  assert.deepEqual(g.chips.queue, []);
});
test("MiniBomb: holding steers a clamped marker; release throws to it", () => {
  const g = chipLab("minibomb", "sword");
  act(g, "chip", idle);
  run(g, 11, true);
  assert.equal(g.player.aim.active, false);
  run(g, 4, true);
  assert.equal(g.player.aim.active, true);
  run(g, 120, true, left);
  const { x, z } = g.player.aim;
  assert.ok(Math.abs(Math.hypot(x, z) - 7) < 1e-9 && x > 5);
  assert.equal(g.player.pose.x, 0, "planted while aiming");
  assert.deepEqual([g.shots.length, g.chips.queue.length], [0, 2]);
  const e = dummy(g, x, z);
  run(g, 60, false);
  assert.equal(taken(e), 50);
  assert.deepEqual(g.chips.queue, ["sword"]);
});
test("MiniBomb: dash cancels targeting without using the chip or dashing", () => {
  const g = chipLab("minibomb", "sword");
  act(g, "chip", idle);
  run(g, 30, true);
  act(g, "dash", idle);
  assert.deepEqual([g.player.aim, g.player.dashT, g.player.dashCd <= 0], [null, 0, true]);
  run(g, 30, true);
  run(g, 60, false);
  assert.deepEqual(g.chips.queue, ["minibomb", "sword"]);
  assert.equal(g.shots.length, 0);
});
test("the open menu pauses combat and ignores action presses", () => {
  const g = chipLab("cannon"),
    e = g.spawn("swordy", {}, { x: 0, z: 6 });
  g.lab.aiPaused = false;
  g.paused = true;
  const before = e.brain.remaining;
  act(g, "chip", idle);
  act(g, "dash", idle);
  run(g, 120, false, left);
  assert.deepEqual(
    [e.brain.remaining, g.player.pose.x, g.player.chipBuffer, g.player.dashT],
    [before, 0, 0, 0],
  );
  g.paused = false;
  run(g, 1);
  assert.ok(e.brain.remaining < before);
});
test("the special button uses chips first and Burst once the queue is empty", () => {
  const g = chipLab("sword");
  g.player.energy = 100;
  act(g, "special", idle);
  run(g, 60);
  assert.deepEqual([g.chips.queue.length, g.player.energy], [0, 100]);
  act(g, "special", idle);
  assert.equal(g.player.energy, 0);
  setQueue(g, ["sword"]);
  g.player.energy = 100;
  act(g, "burst", idle);
  assert.deepEqual([g.player.energy, g.chips.queue.length], [0, 1]);
});
test("chip values are lab-tunable, exported, and never reach survival", () => {
  const g = chipLab("cannon");
  const damage = allParams(g.tuning).find((p) => p.key === "chips.cannon.damage");
  damage.set(g.lab.tuning, 55);
  const e = dummy(g, 0, 5);
  useChip(g);
  assert.equal(taken(e), 55);
  const json = exportConfig(g.lab);
  resetDefaults(g);
  assert.equal(g.tuning.chips.cannon.damage, 40);
  importConfig(g, json);
  assert.equal(g.tuning.chips.cannon.damage, 55);
  g.reset("survival");
  assert.equal(g.tuning.chips.cannon.damage, 40);
});
test("reviving in the lab does not release a half-aimed throw", () => {
  const g = chipLab("minibomb");
  act(g, "chip", idle);
  run(g, 30, true);
  g.state = "over";
  restoreHealth(g);
  run(g, 60);
  assert.deepEqual([g.chips.queue.length, g.shots.length], [1, 0]);
});

const { pressedButtons } = await import("../src/input/padLayout.js");
test("8BitDo Ultimate 2C over Bluetooth: X and Y are moved to their standard slots", () => {
  const pad = (id, mapping, pressed) => ({
    id,
    mapping,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === pressed })),
  });
  const slots = (g) => pressedButtons(g).flatMap((on, i) => (on ? [i] : []));
  const bt = "8BitDo Ultimate 2C Wireless (Vendor: 2dc8 Product: 301b)";
  assert.deepEqual(slots(pad(bt, "", 3)), [2]);
  assert.deepEqual(slots(pad(bt, "", 4)), [3]);
  assert.deepEqual(slots(pad(bt, "", 0)), [0]);
  assert.deepEqual(slots(pad("8BitDo Ultimate 2C Wireless", "", 3)), [2]);
  // the 2.4G receiver and other controllers are untouched
  assert.deepEqual(slots(pad("8BitDo Ultimate 2C (Vendor: 2dc8 Product: 301c)", "", 3)), [3]);
  assert.deepEqual(slots(pad("Xbox Wireless Controller", "standard", 3)), [3]);
});

test("Classic Mettaur: never guards, lines up, and its shockwave hits once", () => {
  const [g, e] = duel("classicMettaur", { x: 3, z: 6 });
  assert.equal(applyDamage(g, e, g.player.pose, { damage: 5 }), true);
  for (let i = 0; i < 600 && e.brain.mode !== "warning"; i++) g.tick(DT, idle);
  assert.equal(e.brain.mode, "warning");
  assert.ok(Math.abs(e.pose.x) <= 0.3, `lined up at ${e.pose.x}`);
  assert.equal(e.pose.a, Math.PI);
  assert.equal(hp(g), 100);
  for (let i = 0; i < 60 && !g.shots.length; i++) g.tick(DT, idle);
  assert.equal(g.shots.length, 1);
  assert.equal(hp(g), 100, "the wave has to travel first");
  for (let i = 0; i < 90; i++) g.tick(DT, idle);
  assert.equal(hp(g), 90);
  assert.equal(g.shots.length, 0);
});
test("Classic Mettaur: sidestepping the wave avoids it", () => {
  const [g, e] = duel("classicMettaur", { x: 0, z: 6 });
  for (let i = 0; i < 300 && !g.shots.length; i++) g.tick(DT, idle);
  place(g, 2, 0);
  for (let i = 0; i < 90; i++) g.tick(DT, idle);
  assert.equal(hp(g), 100);
  assert.equal(e.type, "classicMettaur");
});
test("Classic Mettaur: does not attack out of sight", () => {
  const [g, e] = duel("classicMettaur", { x: 0, z: 6 }, { sightRange: 3 });
  for (let i = 0; i < 300; i++) e.update(g, DT);
  assert.equal(e.brain.mode, "track");
  assert.equal(g.shots.length, 0);
});
test("Classic Mettaur: walks past a pillar before attacking", () => {
  const [g, e] = duel("classicMettaur", { x: 5, z: 9 });
  g.playerDamage = false;
  place(g, 5, 1);
  for (let i = 0; i < 600 && e.brain.mode !== "warning"; i++) g.tick(DT, idle);
  assert.equal(e.brain.mode, "warning");
  assert.ok(e.pose.z < 5, `still behind the pillar at z ${e.pose.z}`);
});
test("Classic Mettaur: only one of a group attacks at a time", () => {
  const g = lab();
  g.playerDamage = false;
  g.spawn("classicMettaur", {}, { x: 0, z: 6 });
  g.spawn("classicMettaur", {}, { x: 6, z: 0 });
  let attacks = 0;
  for (let i = 0; i < 900; i++) {
    g.tick(DT, idle);
    const busy = g.enemies.filter((e) => e.brain.attacking()).length;
    assert.ok(busy <= 1);
    attacks += busy;
  }
  assert.ok(attacks > 0);
});

test("Swordy walks round a pillar instead of sticking or dashing into it", () => {
  for (const [player, start] of [
    [{ x: 5, z: 2 }, { x: 5, z: 9 }], // dead centre behind the pillar
    [{ x: 5, z: 2 }, { x: 5, z: 7 }],
    [{ x: 2, z: 5 }, { x: 9, z: 5.5 }],
    [{ x: -5, z: -3.5 }, { x: -5, z: -9 }],
  ]) {
    const [g, e] = duel("swordy", start);
    g.playerDamage = false;
    place(g, player.x, player.z);
    for (let i = 0; i < 360 && e.brain.mode !== "raise"; i++) g.tick(DT, idle);
    assert.equal(e.brain.mode, "raise", JSON.stringify(start));
    const gap = Math.hypot(e.pose.x - player.x, e.pose.z - player.z);
    assert.ok(gap < 2.2, `stopped ${gap} away`);
  }
});

// ---- Ballast (boss) and destructible ground ----
import { Terrain, CELL, FEET } from "../src/world/terrain.js";
import { createArena } from "../src/world/arena.js";
import {
  fightBoss,
  setBossPhase,
  forceBossAttack,
  repairGround,
} from "../src/lab/actions.js";
import { ATTACKS } from "../src/enemies/behaviors/ballast.js";

// A boss that is past its entrance and only attacks when told.
function boss(point = { x: 0, z: -6 }, overrides = {}) {
  const g = lab(),
    e = g.spawn("ballast", { autoAttack: false, ...overrides }, point);
  e.brain.enter("walk", 0);
  e.pose.a = 0;
  return [g, e];
}
const at = (g, x, z) => Object.assign(g.player.pose, { x, z });
// Cells are addressed by any point inside them.
const dig = (g, x, z, state = "hole") =>
  g.arena.terrain.set(Math.floor(x / CELL), Math.floor(z / CELL), state);
// Start an attack and run the whole simulation until it is released.
function release_(g, e, id) {
  e.brain.force(id);
  g.tick(DT, idle);
  for (let i = 0; i < 200 && e.brain.mode !== "recover"; i++) {
    g.hitstop = 0;
    g.tick(DT, idle);
  }
  assert.equal(e.brain.mode, "recover");
}
function settle(g, frames_ = 150) {
  for (let i = 0; i < frames_; i++) {
    g.hitstop = 0;
    g.tick(DT, idle);
  }
}
const heal = (g) => {
  g.player.health.current = g.player.health.max;
  g.player.inv = 0;
};

test("Ballast: health gates give three phases, announced once each", () => {
  const events = [];
  const g = new Game((name, text) => name === "banner" && events.push(text));
  g.reset("lab");
  const e = g.spawn("ballast", { autoAttack: false }, { x: 0, z: -8 });
  e.brain.enter("walk", 0);
  for (const [share, phase] of [
    [1, 1],
    [0.71, 1],
    [0.7, 2],
    [0.4, 2],
    [0.39, 3],
    [0.1, 3],
  ]) {
    e.health.current = e.health.max * share;
    g.tick(DT, idle);
    assert.equal(e.brain.phase, phase, `at ${share}`);
  }
  assert.deepEqual(events, ["PHASE 2", "PHASE 3"]);
});
test("Ballast: attacks follow phase, distance, cooldowns and avoid repeats", () => {
  const [g, e] = boss();
  const b = e.brain;
  // What a run of choices at one distance would use.
  const picks = (phase, distance) => {
    b.phase = phase;
    b.last = null;
    b.used = {};
    const seen = new Set();
    for (let n = 0; n < 8; n++) {
      const id = b.choose(e, g, distance);
      if (!id) continue;
      b.used[id] = n;
      b.last = id;
      seen.add(id);
    }
    return [...seen].sort();
  };
  e.pose.a = 0;
  at(g, 0, 2);
  assert.deepEqual(picks(1, 8), ["shockwave"]);
  assert.deepEqual(picks(1, 2.5), ["swing"]);
  assert.ok(picks(2, 8).includes("slam") && !picks(2, 8).includes("throw"));
  assert.ok(picks(3, 8).includes("throw"));
  assert.ok(!picks(3, 8).includes("swing"));
  // Not the same attack twice while another is ready.
  b.phase = 3;
  b.last = "shockwave";
  assert.notEqual(b.choose(e, g, 8), "shockwave");
  b.last = "swing";
  assert.equal(b.choose(e, g, 2), "slam");
  // Cooldowns remove an attack.
  b.cooldowns.slam = b.cooldowns.throw = b.cooldowns.shockwave = 1;
  assert.equal(b.choose(e, g, 8), null);
});
test("Ballast: a live fight uses every unlocked attack and keeps recovery", () => {
  for (const phase of [1, 2, 3]) {
    const [g, e] = boss({ x: 0, z: -6 }, { autoAttack: true });
    setBossPhaseOn(e, phase);
    g.playerDamage = false;
    const started = new Set(),
      recoveries = {};
    let mode = e.brain.mode;
    for (let i = 0; i < 60 * 60; i++) {
      // The player alternates between close and far.
      at(g, 0, Math.floor(i / 300) % 2 ? e.pose.z + 2 : 7);
      g.hitstop = 0;
      g.tick(DT, idle);
      if (mode !== "recover" && e.brain.mode === "recover") {
        started.add(e.brain.attack);
        recoveries[e.brain.attack] = e.brain.remaining;
      }
      mode = e.brain.mode;
    }
    const expected = ["shockwave", "swing", "slam", "throw"].slice(0, phase + 1);
    assert.deepEqual([...started].sort(), expected.sort(), "phase " + phase);
    for (const id of started) {
      const want = e.config[id].recovery * (phase === 3 ? 0.8 : 1);
      assert.ok(Math.abs(recoveries[id] - want) < 1e-9, id);
    }
  }
});
function setBossPhaseOn(e, phase) {
  e.health.current = e.health.max * [1, 0.7, 0.3][phase - 1];
}
test("Ballast: direction and target lock for the end of every windup", () => {
  for (const id of ATTACKS) {
    const [g, e] = boss();
    g.playerDamage = false;
    at(g, 0, 0);
    e.brain.force(id);
    g.tick(DT, idle);
    while (e.brain.mode === "aim") g.tick(DT, idle);
    assert.equal(e.brain.mode, "commit", id);
    const before = JSON.stringify([e.brain.telegraph(e, g).area, e.pose, e.brain.target]);
    at(g, 8, -6);
    g.tick(DT, idle);
    g.tick(DT, idle);
    assert.equal(
      JSON.stringify([e.brain.telegraph(e, g).area, e.pose, e.brain.target]),
      before,
      id,
    );
  }
  // A committed swing does not turn to hit someone who got behind it.
  const [g, e] = boss({ x: 0, z: 0 });
  at(g, 0, 2.2);
  e.brain.force("swing");
  g.tick(DT, idle);
  while (e.brain.mode === "aim") g.tick(DT, idle);
  at(g, 0, -2.2);
  settle(g, 40);
  assert.equal(e.pose.a, 0);
  assert.equal(hp(g), 100);
});
test("Ballast: the shockwave travels, and a hole stops it", () => {
  const fire = (holes) => {
    const [g, e] = boss({ x: 0.75, z: -8 });
    for (const [x, z] of holes) dig(g, x, z);
    at(g, 0.75, 5);
    release_(g, e, "shockwave");
    const early = hp(g);
    settle(g);
    return { g, e, early, late: hp(g) };
  };
  const open = fire([]);
  assert.equal(open.early, 100, "not an instant hit");
  assert.equal(open.late, 85);
  assert.equal(fire([[0.75, 0.75]]).late, 100);
  // Rule: touching any part of the width stops the whole wave.
  assert.equal(fire([[2.25, 0.75]]).late, 100);
  // A hole well to the side does not.
  assert.equal(fire([[3.75, 0.75]]).late, 85);
  // Ground that collapses while the wave is on its way also stops it.
  const [g, e] = boss({ x: 0.75, z: -8 });
  at(g, 0.75, 5);
  release_(g, e, "shockwave");
  settle(g, 10);
  dig(g, 0.75, 0.75);
  settle(g);
  assert.equal(hp(g), 100);
});
test("Ballast: the thrown anchor crosses holes", () => {
  const [g, e] = boss({ x: 0.75, z: -8 });
  for (const x of [-0.75, 0.75, 2.25]) dig(g, x, 0.75);
  at(g, 0.75, 5);
  release_(g, e, "throw");
  settle(g);
  assert.equal(hp(g), 100 - e.config.throw.damage);
});
test("player shots and chips travel over holes", () => {
  for (const use of ["blast", "cannon"]) {
    const [g, e] = boss({ x: 0.75, z: 5 });
    g.playerDamage = false;
    at(g, 0.75, -2);
    dig(g, 0.75, 0.75);
    g.player.pose.a = 0;
    if (use === "cannon") {
      setQueue(g, ["cannon"]);
      refillChips(g);
      act(g, "chip", idle);
    } else act(g, "shot", idle);
    settle(g, 90);
    assert.ok(e.health.current < e.health.max, use);
  }
});
test("cracked ground holds until the player steps off, then collapses", () => {
  const g = lab(),
    t = g.arena.terrain;
  dig(g, 0.75, 3.75, "cracked");
  at(g, 0.75, 0.75);
  frames(g, 5);
  assert.equal(t.state(0.75, 3.75), "cracked", "untouched ground stays");
  at(g, 0.75, 3.75);
  frames(g, 30);
  assert.equal(t.state(0.75, 3.75), "cracked", "safe while standing on it");
  at(g, 0.75, 2.9);
  frames(g, 1);
  assert.equal(t.state(0.75, 3.75), "cracked", "not clear of it yet");
  at(g, 0.75, 2.6);
  frames(g, 1);
  assert.equal(t.state(0.75, 3.75), "hole");
  assert.equal(t.state(0.75, 2.6), "normal");
});
test("holes block walking, dashing, knockback and enemies", () => {
  const edge = 3 - FEET;
  const g = lab();
  dig(g, 0.75, 3.75);
  const forward = { x: 0, z: 1, len: 1 };
  const inside = () => g.arena.terrain.state(g.player.pose.x, g.player.pose.z);
  at(g, 0.75, 0);
  for (let i = 0; i < 90; i++) g.tick(DT, forward);
  assert.ok(Math.abs(g.player.pose.z - edge) < 1e-6);
  at(g, 0.75, 1.5);
  act(g, "dash", forward);
  for (let i = 0; i < 30; i++) {
    g.tick(0.033, forward);
    assert.notEqual(inside(), "hole");
  }
  at(g, 0.75, 2);
  g.player.motion.vz = 30;
  for (let i = 0; i < 30; i++) {
    g.tick(0.033, idle);
    assert.notEqual(inside(), "hole");
  }
  const e = g.spawn("swordy", {}, { x: 0.75, z: 3.75 });
  collide(e.pose, e.collider.radius, g.arena);
  assert.notEqual(g.arena.terrain.state(e.pose.x, e.pose.z), "hole");
});
test("Ballast walks round holes to reach the player", () => {
  const [g, e] = boss({ x: 0.75, z: -5 });
  g.playerDamage = false;
  for (const x of [-2.25, -0.75, 0.75, 2.25]) dig(g, x, -0.75);
  at(g, 0.75, 4);
  for (let i = 0; i < 60 * 12; i++) g.tick(DT, idle);
  const gap = Math.hypot(e.pose.x - 0.75, e.pose.z - 4);
  assert.ok(gap < 2.3, `stopped ${gap} away`);
});
test("no hole layout leaves Ballast wedged or standing over a hole", () => {
  let seed = 11;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const size of [18, 21, 24])
    for (let run = 0; run < 20; run++) {
      const g = new Game();
      g.reset("lab");
      resizeArena(g, size, size);
      const t = g.arena.terrain;
      for (let i = 0; i < 12; i++)
        t.crack({ x: (random() - 0.5) * size, z: (random() - 0.5) * size }, 3, 6, 24);
      for (const cell of t.cells.values()) cell.state = "hole";
      const spot = () => {
        const p = { x: (random() - 0.5) * size, z: (random() - 0.5) * size };
        collide(p, 1, g.arena);
        return p;
      };
      const e = g.spawn("ballast", { autoAttack: false }, spot());
      e.brain.enter("walk", 0);
      const p = spot();
      at(g, p.x, p.z);
      collide(g.player.pose, 0.4, g.arena);
      g.playerDamage = false;
      for (let i = 0; i < 60 * 14; i++) {
        g.tick(DT, idle);
        assert.notEqual(t.state(e.pose.x, e.pose.z), "hole");
      }
      const gap = Math.hypot(e.pose.x - g.player.pose.x, e.pose.z - g.player.pose.z);
      assert.ok(gap < 2.7, `size ${size} run ${run}: ${gap.toFixed(2)} apart`);
    }
});
test("Ballast moves at 65% of player speed", () => {
  const [g, e] = boss({ x: 0, z: -8 });
  at(g, 0, 8);
  const z = e.pose.z;
  g.tick(0.1, idle);
  assert.ok(Math.abs(e.pose.z - z - 5.6 * 0.65 * 0.1) < 1e-9);
});
test("Ballast: the Anchor Swing knocks the player a long way back", () => {
  const [g, e] = boss({ x: 0, z: 0 });
  at(g, 0, 2);
  release_(g, e, "swing");
  settle(g, 60);
  assert.equal(hp(g), 75);
  assert.ok(g.player.pose.z > 4, `ended at ${g.player.pose.z}`);
});
test("Ballast: every warning matches the area that does damage", () => {
  for (const id of ATTACKS) {
    let inside = 0,
      outside = 0;
    for (let x = -5; x <= 5; x += 1.25)
      for (let z = -3; z <= 9; z += 1.5) {
        const [g, e] = boss({ x: 0, z: -4 });
        at(g, 0, 1);
        e.brain.force(id);
        g.tick(DT, idle);
        while (e.brain.mode === "aim") g.tick(DT, idle);
        const { area, origin = e.pose } = e.brain.telegraph(e, g);
        // Skip positions where the body would be shoved or touching the edge.
        if (Math.hypot(x - e.pose.x, z - e.pose.z) < 1.5) continue;
        const touches = (r) => {
          if (area.shape !== "path") return overlaps(area, origin, { x, z }, r);
          const dx = Math.sin(area.a),
            dz = Math.cos(area.a),
            along = (x - area.x) * dx + (z - area.z) * dz,
            near = Math.max(0, Math.min(area.length, along));
          return (
            Math.hypot(x - area.x - dx * near, z - area.z - dz * near) <
            area.radius + r
          );
        };
        const r = g.player.collider.radius;
        if (touches(r - 0.1) !== touches(r + 0.1)) continue;
        const expected = touches(r);
        at(g, x, z);
        heal(g);
        settle(g, 140);
        const hit = hp(g) < 100;
        assert.equal(hit, expected, `${id} at ${x},${z}`);
        hit ? inside++ : outside++;
      }
    assert.ok(inside > 0 && outside > 0, `${id}: ${inside}/${outside}`);
  }
});
test("Deep Slam cracks ground within its area and respects the limit", () => {
  const [g, e] = boss({ x: 0, z: -8 });
  g.playerDamage = false;
  const t = g.arena.terrain;
  at(g, 0.75, 1);
  release_(g, e, "slam");
  assert.equal(t.count("cracked"), 7);
  assert.equal(t.count("hole"), 0);
  for (const cell of t.cells.values())
    assert.ok(Math.hypot((cell.i + 0.5) * CELL - 0.75, (cell.j + 0.5) * CELL - 1) <= 3);
  for (let i = 0; i < 40; i++) {
    at(g, ((i * 5) % 17) - 8, ((i * 7) % 15) - 7);
    e.brain.enter("walk", 0);
    release_(g, e, "slam");
    assert.ok(t.count() <= 24);
  }
  assert.ok(t.count() > 14);
});
test("destroyed ground can never seal anyone in", () => {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const size of [12, 18, 19, 21, 24, 27, 31, 40]) {
    const arena = createArena(size, size),
      t = arena.terrain;
    for (let i = 0; i < 400; i++)
      t.crack(
        { x: (random() - 0.5) * size, z: (random() - 0.5) * size },
        3,
        7,
        200,
      );
    // The smallest arenas have no room for holes at all.
    assert.ok(size < 18 || t.count() > 5);
    // Worst case: all of it collapses. Flood the floor with the real collision.
    for (const cell of t.cells.values()) cell.state = "hole";
    const step = 0.25,
      key = (p) => Math.round(p.x / step) + "," + Math.round(p.z / step);
    const open = (p) => {
      if (arena.pillars.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < c.r))
        return false;
      const q = { ...p };
      collide(q, 0.4, arena);
      return Math.hypot(q.x - p.x, q.z - p.z) < 1e-6;
    };
    const all = new Map();
    for (let x = -size / 2; x <= size / 2; x += step)
      for (let z = -size / 2; z <= size / 2; z += step)
        if (open({ x, z })) all.set(key({ x, z }), { x, z });
    const [first] = all.values(),
      seen = new Set([key(first)]),
      queue = [first];
    for (let n = 0; n < queue.length; n++)
      for (const [dx, dz] of [-1, 0, 1].flatMap((a) =>
        [-step, 0, step].map((b) => [a * step, b]),
      )) {
        const k = key({ x: queue[n].x + dx, z: queue[n].z + dz });
        if (all.has(k) && !seen.has(k)) {
          seen.add(k);
          queue.push(all.get(k));
        }
      }
    // Every standable spot is still connected: no pockets at all.
    assert.equal(seen.size, all.size, `size ${size}`);
  }
});
test("battlefield damage resets on repair, encounter reset and survival", () => {
  const g = lab();
  fightBoss(g);
  dig(g, 0.75, 3.75);
  repairGround(g);
  assert.equal(g.arena.terrain.count(), 0);
  dig(g, 0.75, 3.75);
  resetEncounter(g);
  assert.equal(g.arena.terrain.count(), 0);
  dig(g, 0.75, 3.75);
  g.reset("survival");
  assert.equal(g.arena.terrain.count(), 0);
  dig(g, 0.75, 3.75);
  g.reset("survival");
  assert.equal(g.arena.terrain.count(), 0);
});
test("lab: the boss is fought alone, by phase and by single attack", () => {
  const g = lab();
  spawnEnemies(g, "mettaur", 2);
  const e = fightBoss(g);
  assert.deepEqual(g.enemies.map((x) => x.type), ["ballast"]);
  for (const phase of [3, 1, 2]) {
    setBossPhase(g, phase);
    assert.equal(e.brain.phaseOf(e), phase);
  }
  g.playerDamage = false;
  settle(g, 90);
  for (const id of ATTACKS) {
    forceBossAttack(g, id);
    g.tick(DT, idle);
    assert.equal(e.brain.attack, id);
    assert.ok(e.brain.winding());
  }
});
test("Ballast stays hittable and its defeat ends the encounter", () => {
  const events = [];
  const g = new Game((name, text) => name === "banner" && events.push(text));
  g.reset("lab");
  const e = g.spawn("ballast", { autoAttack: false }, { x: 0, z: -8 });
  e.brain.enter("walk", 0);
  at(g, 0, 4);
  for (const mode of ["walk", "aim", "commit", "recover"]) {
    e.brain.enter(mode, 5);
    e.brain.attack = "swing";
    assert.ok(applyDamage(g, e, g.player.pose, { damage: 1 }), mode);
  }
  e.brain.enter("walk", 0);
  release_(g, e, "throw");
  assert.equal(g.shots.length, 1);
  applyDamage(g, e, g.player.pose, { damage: 5000 });
  assert.equal(g.enemies.length, 0);
  assert.equal(g.kos, 1);
  assert.ok(g.shots.every((s) => s.destroyed));
  assert.ok(events.includes("BOSS DEFEATED"));
  settle(g);
  assert.equal(hp(g), 100);
});
// A missing handler throws in the browser and freezes the game.
test("every event the simulation emits has a browser handler", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
  const handlers = read("../src/core/app.js") + read("../src/rendering/effects.js");
  for (const file of readdirSync(new URL("../src/", import.meta.url), { recursive: true })) {
    if (!file.endsWith(".js")) continue;
    for (const [, name] of read("../src/" + file).matchAll(/emit\(\s*"(\w+)"/g))
      assert.match(handlers, new RegExp(`\\n\\s*(async )?${name}\\b`), `${name} in ${file}`);
  }
});
