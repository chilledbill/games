// Outlines of the exact shapes the simulation tests. Pooled to avoid per-frame allocation.
import { T, scene } from "./scene.js";

const POINTS = 66,
  pool = [];
let used = 0;
function line(color, opacity, points) {
  let item = pool[used];
  if (!item) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(POINTS * 3), 3),
    );
    item = new T.LineLoop(
      geometry,
      new T.LineBasicMaterial({ transparent: true, depthTest: false }),
    );
    item.frustumCulled = false;
    item.renderOrder = 5;
    scene.add(item);
    pool.push(item);
  }
  used++;
  item.visible = true;
  item.material.color.set(color);
  item.material.opacity = opacity;
  const position = item.geometry.attributes.position;
  points.forEach(([x, z], i) => position.setXYZ(i, x, 0.08, z));
  position.needsUpdate = true;
  item.geometry.setDrawRange(0, points.length);
}
function arc(x, z, radius, from, to, steps) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps;
    return [x + Math.sin(a) * radius, z + Math.cos(a) * radius];
  });
}
const ring = (pose, radius, color, opacity = 1) =>
  line(color, opacity, arc(pose.x, pose.z, radius, 0, Math.PI * 2, 48));
function cone(pose, range, half, color, opacity) {
  if (half >= Math.PI) return ring(pose, range, color, opacity);
  line(color, opacity, [
    [pose.x, pose.z],
    ...arc(pose.x, pose.z, range, pose.a - half, pose.a + half, 48),
  ]);
}
function box(pose, area, color, opacity) {
  const fx = Math.sin(pose.a),
    fz = Math.cos(pose.a),
    w = area.halfWidth;
  line(
    color,
    opacity,
    [
      [0, -w],
      [0, w],
      [area.length, w],
      [area.length, -w],
    ].map(([along, side]) => [
      pose.x + fx * along + fz * side,
      pose.z + fz * along - fx * side,
    ]),
  );
}
function corridor(path, color, opacity) {
  const end = {
    x: path.x + Math.sin(path.a) * path.length,
    z: path.z + Math.cos(path.a) * path.length,
  };
  const side = Math.PI / 2;
  line(color, opacity, [
    ...arc(end.x, end.z, path.radius, path.a - side, path.a + side, 16),
    ...arc(path.x, path.z, path.radius, path.a + side, path.a + 3 * side, 16),
  ]);
}

export function drawDebug(game) {
  used = 0;
  if (game.lab?.hitboxes) {
    const p = game.player,
      { combo, sword } = game.tuning;
    ring(p.pose, p.collider.radius, "#8dff9e");
    // Centre point; instant attacks and cannon shells test the whole ring.
    ring(p.pose, 0.06, "#ffffff");
    const next = p.atk ? p.atk.c : combo[p.comboT > 0 ? p.combo % 3 : 0];
    cone(p.pose, next.range, next.arc, "#35e6ff", p.atk ? 1 : 0.45);
    ring(p.pose, sword.closeHit, "#35e6ff", 0.45);
    if (sword.assist)
      ring(p.pose, next.range + sword.assistRange, "#ffffff", 0.18);
    const { blaster } = game.tuning;
    if (blaster.assist)
      cone(p.pose, blaster.range, blaster.assistAngle, "#8dff9e", 0.25);
    for (const e of game.enemies) {
      ring(e.pose, e.collider.radius, "#ffd24a");
      for (const { area, origin = e.pose, live } of e.brain.debugAreas(
        e,
        game,
      )) {
        const opacity = live ? 1 : 0.35;
        if (area.shape === "path") corridor(area, "#ff6b6b", opacity);
        else if (area.shape === "rect") box(origin, area, "#ff6b6b", opacity);
        else if (area.shape === "circle")
          ring(origin, area.range, "#ff9d6b", opacity);
        else cone(origin, area.range, area.arc, "#ff6b6b", opacity);
      }
    }
    for (const shot of game.shots)
      if (!shot.destroyed)
        ring(
          shot.pose,
          shot.flight.path.radius,
          shot.faction === "player" ? "#8dff9e" : "#ff6b6b",
        );
    for (const pillar of game.arena.pillars)
      ring(pillar, pillar.r, "#b45cff", 0.6);
  }
  for (let i = used; i < pool.length; i++) pool[i].visible = false;
}
