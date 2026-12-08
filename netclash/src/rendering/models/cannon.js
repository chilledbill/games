// Stationary cannon with a spinning barrel ring and its pursuing crosshair.
import { T, scene, mat, flat, box } from "../scene.js";
import { drop } from "../effects.js";
function tube(radius, length, material, z) {
  const mesh = new T.Mesh(
    new T.CylinderGeometry(radius, radius, length, 14),
    material,
  );
  mesh.rotation.x = Math.PI / 2;
  mesh.position.z = z;
  mesh.castShadow = true;
  return mesh;
}
export function build(inner, m) {
  const barrel = new T.Group();
  barrel.position.y = 0.72;
  const spin = new T.Group();
  spin.position.z = 0.72;
  const dark = mat(0x1d2338);
  spin.add(
    tube(0.27, 0.12, dark, 0),
    box(0.09, 0.09, 0.16, mat(0xffd24a, 0.8), 0, 0.28, 0),
    box(0.09, 0.09, 0.16, mat(0xffd24a, 0.8), 0, -0.28, 0),
  );
  barrel.add(tube(0.22, 0.95, m, 0.25), spin);
  inner.add(
    box(0.95, 0.18, 0.95, dark, 0, 0.09, 0),
    box(0.55, 0.42, 0.55, m, 0, 0.38, 0),
    barrel,
  );

  const cursor = new T.Group();
  const paint = flat(0xffd24a, 0.95);
  paint.depthTest = false;
  const ring = new T.Mesh(new T.RingGeometry(0.5, 0.62, 28), paint);
  ring.rotation.x = -Math.PI / 2;
  cursor.add(ring);
  for (const [x, z, w, d] of [
    [0, -0.65, 0.09, 0.5],
    [0, 0.65, 0.09, 0.5],
    [-0.65, 0, 0.5, 0.09],
    [0.65, 0, 0.5, 0.09],
  ]) {
    const tick = new T.Mesh(new T.PlaneGeometry(w, d), paint);
    tick.rotation.x = -Math.PI / 2;
    tick.position.set(x, 0, z);
    cursor.add(tick);
  }
  cursor.renderOrder = 4;
  cursor.visible = false;
  scene.add(cursor);
  return { barrel, spin, cursor, paint };
}
export function animate(parts, enemy) {
  const { mode, remaining, cursor } = enemy.brain,
    locked = mode === "locked";
  parts.spin.rotation.z += locked ? 0.5 : mode === "tracking" ? 0.15 : 0.01;
  // Recoil just after firing.
  const since = enemy.config.attack.recovery - remaining;
  parts.barrel.position.z =
    mode === "recover" && since < 0.18 ? -0.22 * (1 - since / 0.18) : 0;
  parts.cursor.visible = !!cursor;
  if (!cursor) return;
  parts.cursor.position.set(cursor.x, 0.12, cursor.z);
  parts.paint.color.setHex(locked ? 0xff2a2a : 0xffd24a);
  parts.cursor.rotation.y = locked ? Math.PI / 4 : parts.cursor.rotation.y + 0.04;
  const lockSize = 1 + Math.max(0, remaining / enemy.config.lockTime) * 0.8;
  parts.cursor.scale.setScalar(locked ? lockSize : 1);
}
export function dispose(parts) {
  drop(parts.cursor);
}
