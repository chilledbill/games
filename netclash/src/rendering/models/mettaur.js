// Small body under a hard hat. The hat lifts when the Mettaur is exposed.
import { T, mat, box } from "../scene.js";
export function build(inner, m) {
  const body = new T.Group();
  body.add(
    box(0.5, 0.42, 0.42, mat(0x2b2f45), 0, 0.3, 0),
    box(0.1, 0.14, 0.05, mat(0xffffff, 1), -0.11, 0.38, 0.22),
    box(0.1, 0.14, 0.05, mat(0xffffff, 1), 0.11, 0.38, 0.22),
    box(0.18, 0.1, 0.28, mat(0xff9d3a), -0.18, 0.05, 0.06),
    box(0.18, 0.1, 0.28, mat(0xff9d3a), 0.18, 0.05, 0.06),
  );
  const pick = new T.Group();
  pick.add(
    box(0.07, 0.6, 0.07, mat(0x8a5a32), 0, 0.3, 0),
    box(0.4, 0.1, 0.1, mat(0xc9d4e8), 0, 0.6, 0),
  );
  pick.position.set(0.36, 0.3, 0.05);
  const helmet = new T.Group();
  const dome = new T.Mesh(
    new T.SphereGeometry(0.46, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    m,
  );
  dome.castShadow = true;
  const brim = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 0.07, 16), m);
  const cross = mat(0x1d2338);
  helmet.add(
    dome,
    brim,
    box(0.3, 0.07, 0.04, cross, 0, 0.2, 0.43),
    box(0.07, 0.24, 0.04, cross, 0, 0.2, 0.43),
  );
  inner.add(body, pick, helmet);
  return { body, pick, helmet, open: 0 };
}
export function animate(parts, enemy) {
  const { mode } = enemy.brain;
  const target = mode === "warning" || mode === "recover" ? 1 : 0;
  parts.open += (target - parts.open) * 0.35;
  const k = parts.open;
  parts.helmet.position.set(0, 0.07 + 0.62 * k, -0.08 * k);
  parts.helmet.rotation.x = -0.35 * k;
  parts.body.visible = parts.pick.visible = k > 0.08;
  parts.body.scale.y = parts.pick.scale.y = Math.max(0.05, k);
  // Pickaxe goes back during the warning and slams down on impact.
  parts.pick.rotation.x = mode === "warning" ? -0.9 : 1.5;
}
// The classic one never hides: the hat stays on its head.
export function animateClassic(parts, enemy) {
  parts.helmet.position.set(0, 0.52, 0);
  parts.pick.rotation.x = enemy.brain.mode === "warning" ? -0.9 : 0.3;
  if (enemy.brain.mode === "recover") parts.pick.rotation.x = 1.5;
}
