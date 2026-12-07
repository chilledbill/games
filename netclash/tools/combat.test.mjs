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
