import test from "node:test";
import assert from "node:assert/strict";
import { Entity } from "../src/entities/Entity.js";
import { Game } from "../src/core/Game.js";
import { act } from "../src/player/controller.js";
import { applyDamage } from "../src/combat/damage.js";
import { contains, enemyArea } from "../src/combat/geometry.js";
import { release } from "../src/combat/attack.js";
import { registry, configureEnemy } from "../src/enemies/registry.js";
import { encounter } from "../src/config/encounters.js";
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
} from "../src/lab/actions.js";
import { allParams } from "../src/lab/params.js";
import { exportConfig, importConfig } from "../src/lab/configFile.js";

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
    Array(3).fill("chaser"),
  );
  assert.deepEqual(encounter(3).groups, [
    ["chaser", 3],
    ["shooter", 1],
    ["brute", 1],
  ]);
  assert.deepEqual(encounter(12).groups, [
    ["chaser", 5],
    ["shooter", 4],
    ["brute", 2],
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
  assert.equal(g.enemies.length, 3);
  summonWave(g);
  assert.equal(g.enemies.length, 8);
  clearEncounter(g);
  summonWave(g);
  assert.equal(g.enemies.length, 3);
  for (let i = 0; i < 12; i++) summonWave(g);
  assert.equal(g.enemies.length, MAX_ENEMIES);
});
