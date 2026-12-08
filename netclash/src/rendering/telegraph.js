import { T, flat, scene } from "./scene.js";
import { sector, drop } from "./effects.js";
import { clamp } from "../core/math.js";

// A flat strip one unit long, stretched forward from its origin.
function strip(halfWidth, color, opacity) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2 * halfWidth, 1),
    flat(color, opacity),
  );
  mesh.geometry.rotateX(-Math.PI / 2);
  return mesh;
}
function stretch(mesh, length) {
  mesh.scale.z = length;
  mesh.position.z = length / 2;
}
export function syncWarning(view, enemy, game) {
  const { config, pose, brain } = enemy;
  // The brain hands over the same shape it will test for damage.
  const warning = config.warning.visible && brain.telegraph(enemy, game);
  if (!warning) {
    clearWarning(view);
    return;
  }
  const { area } = warning,
    color = config.warning.color;
  const key = [
    area.shape,
    area.range,
    area.arc,
    area.radius,
    area.halfWidth,
    color,
  ].join(",");
  if (view.warningKey !== key) {
    clearWarning(view);
    const g = new T.Group();
    view.warning = g;
    view.warningKey = key;
    scene.add(g);
    if (area.shape === "sector" || area.shape === "circle") {
      const half = area.arc ?? Math.PI;
      g.add(sector(area.range, half, color, 0.25));
      g.userData.fill = sector(area.range, half, color, 0.4);
      g.add(g.userData.fill);
    } else if (area.shape === "rect") {
      g.add(strip(area.halfWidth, color, 0.28));
      g.userData.fill = strip(area.halfWidth, color, 0.42);
      g.add(g.userData.fill);
    } else {
      g.add(strip(area.radius, color, 0.3));
      for (const angle of [Math.PI, 0]) {
        const cap = sector(area.radius, Math.PI / 2, color, 0.3);
        cap.rotation.y = angle;
        g.add(cap);
      }
    }
  }
  const g = view.warning;
  g.rotation.y = pose.a;
  if (area.shape === "path") {
    g.visible = area.length > 0;
    g.position.set(area.x, 0.05, area.z);
    g.children[0].scale.z = area.length;
    g.children[0].position.z = area.length / 2;
    g.children[2].position.z = area.length;
  } else if (area.shape === "rect") {
    g.visible = area.length > 0;
    g.position.set(pose.x, 0.05, pose.z);
    const fill = clamp(warning.fill, 0.01, 1);
    stretch(g.children[0], area.length);
    stretch(g.userData.fill, area.length * fill);
  } else {
    // Some areas are centred away from the attacker.
    const at = warning.origin ?? pose;
    g.position.set(at.x, 0.05, at.z);
    g.userData.fill.scale.setScalar(clamp(warning.fill, 0.01, 1));
  }
}
export function clearWarning(view) {
  if (view.warning) drop(view.warning);
  view.warning = null;
  view.warningKey = null;
}
