// Humanoid with an oversized blade; the pose shows which strike is coming.
import { T, mat, box } from "../scene.js";
export function build(inner, m) {
  const body = new T.Group(),
    dark = mat(0x1d2338),
    steel = mat(0xdfefff, 0.35);
  body.add(
    box(0.18, 0.45, 0.2, dark, -0.15, 0.23, 0),
    box(0.18, 0.45, 0.2, dark, 0.15, 0.23, 0),
    box(0.55, 0.55, 0.34, m, 0, 0.72, 0),
    box(0.34, 0.3, 0.32, m, 0, 1.17, 0),
    box(0.26, 0.07, 0.05, mat(0xff5a5a, 1), 0, 1.19, 0.17),
    box(0.08, 0.24, 0.3, m, 0, 1.42, -0.02),
  );
  const sword = new T.Group();
  sword.position.set(0.42, 0.85, 0.05);
  sword.rotation.order = "YXZ";
  sword.add(
    box(0.1, 0.28, 0.1, dark, 0, 0.05, 0),
    box(0.4, 0.08, 0.14, mat(0xffd24a, 0.6), 0, 0.22, 0),
    box(0.2, 1.25, 0.07, steel, 0, 0.88, 0),
  );
  body.add(sword);
  inner.add(body);
  return { body, sword };
}
export function animate(parts, enemy) {
  const { mode, choice } = enemy.brain,
    raised = mode === "raise" || mode === "commit";
  let tilt = 2.1,
    yaw = 0,
    lean = 0;
  if (mode === "dash") {
    tilt = 2.5;
    lean = 0.45;
  } else if (raised && choice === "long") tilt = -0.45;
  else if (raised) {
    tilt = 1.45;
    yaw = -2;
    lean = 0.1;
  } else if (mode === "recover") {
    tilt = choice === "long" ? 1.85 : 1.55;
    yaw = choice === "long" ? 0 : 1.5;
    lean = 0.25;
  }
  const speed = mode === "recover" ? 0.6 : 0.3;
  parts.sword.rotation.x += (tilt - parts.sword.rotation.x) * speed;
  parts.sword.rotation.y += (yaw - parts.sword.rotation.y) * speed;
  parts.body.rotation.x += (lean - parts.body.rotation.x) * 0.4;
}
