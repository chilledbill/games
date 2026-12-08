import { T, scene, camera, mat, flat, box } from "./scene.js";
import { clamp } from "../core/math.js";
import { syncWarning, clearWarning } from "./telegraph.js";
import { drop } from "./effects.js";
import * as mettaur from "./models/mettaur.js";
import * as cannon from "./models/cannon.js";
import * as swordy from "./models/swordy.js";
import * as ballast from "./models/ballast.js";
const classicMettaur = { build: mettaur.build, animate: mettaur.animateClassic };
const models = { mettaur, cannon, swordy, classicMettaur, ballast };
export function makeEnemyView(enemy) {
  const d = enemy.config,
    { x, z } = enemy.pose;
  const g = new T.Group(),
    m = mat(d.color, 0.2),
    s = enemy.collider.radius / 0.45;
  const inner = new T.Group();
  inner.scale.setScalar(s);
  g.add(inner);
  const model = models[d.visual];
  const parts = model?.build(inner, m);
  // "hover" and the walker below belong to the retired enemies.
  if (!model && d.visual === "hover") {
    const core = new T.Mesh(new T.OctahedronGeometry(0.5), m);
    core.position.y = 0.95;
    core.castShadow = true;
    inner.add(core);
    inner.add(box(0.18, 0.18, 0.5, mat(0x200c20), 0, 0.95, 0.45));
  } else if (!model) {
    inner.add(
      box(0.7, 0.7, 0.6, m, 0, 0.55, 0),
      box(0.45, 0.35, 0.4, m, 0, 1.08, 0),
      box(0.32, 0.09, 0.05, mat(0xffffff, 1), 0, 1.1, 0.22),
    );
    inner.add(
      box(0.2, 0.5, 0.25, m, -0.52, 0.5, 0.1),
      box(0.2, 0.5, 0.25, m, 0.52, 0.5, 0.1),
    );
  }
  const bar = new T.Group();
  const bg = new T.Mesh(new T.PlaneGeometry(1, 0.1), flat(0x000000, 0.7));
  const fillGeo = new T.PlaneGeometry(1, 0.1);
  fillGeo.translate(0.5, 0, 0);
  const fill = new T.Mesh(fillGeo, flat(d.color));
  fill.position.set(-0.5, 0, 0.01);
  bar.add(bg, fill);
  bar.position.y = (model?.barHeight ?? 1.8) * s;
  g.add(bar);
  g.position.set(x, 0, z);
  scene.add(g);
  const marker = new T.Mesh(
    new T.RingGeometry(enemy.collider.radius, enemy.collider.radius + 0.18, 24),
    flat(d.color, 0.9),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.position.set(x, 0.04, z);
  scene.add(marker);
  inner.visible = false;
  bar.visible = false;
  return {
    model,
    parts,
    g,
    inner,
    bar,
    fill,
    m,
    marker,
    visual: d.visual,
    color: d.color,
    radius: enemy.collider.radius,
  };
}
// A tall body in front of the player turns translucent. The camera looks from +X +Z.
function seeThrough(v, pose, player) {
  const dx = pose.x - player.x,
    dz = pose.z - player.z,
    hides = dx + dz > 0.5 && dx + dz < 7 && Math.abs(dx - dz) < 2.4;
  if (v.faded === hides) return;
  v.faded = hides;
  v.inner.traverse((o) => {
    if (!o.material) return;
    o.material.transparent = hides;
    o.material.opacity = hides ? 0.35 : 1;
    o.material.needsUpdate = true;
  });
}
export function drawEnemy(v, e, game) {
  const { pose, brain, config } = e;
  v.inner.visible = brain.mode !== "spawn";
  // A boss shows its health in the HUD instead.
  v.bar.visible = v.inner.visible && !brain.boss;
  v.marker.visible = brain.mode === "spawn";
  v.marker.position.set(pose.x, 0.04, pose.z);
  v.marker.scale.setScalar(1 + Math.max(0, brain.remaining) * 1.2);
  v.g.position.set(pose.x, 0, pose.z);
  v.inner.rotation.y = pose.a;
  v.m.emissive.setHex(e.flash > 0 ? 0xffffff : config.color);
  v.m.emissiveIntensity = e.flash > 0 ? 0.9 : 0.2;
  v.fill.scale.x = clamp(e.health.current / e.health.max, 0.001, 1);
  v.bar.quaternion.copy(camera.quaternion);
  v.model?.animate(v.parts, e);
  if (brain.boss) seeThrough(v, pose, game.player.pose);
  syncWarning(v, e, game);
}
export function dropEnemy(v) {
  clearWarning(v);
  v.model?.dispose?.(v.parts);
  drop(v.g);
  drop(v.marker);
}
