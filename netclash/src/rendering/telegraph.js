import { T, flat, scene } from "./scene.js";
import { sector, drop } from "./effects.js";
import { enemyArea } from "../combat/geometry.js";
import { clamp } from "../core/math.js";

export function syncWarning(view, enemy, arena) {
  const { config, pose, brain } = enemy;
  if (
    brain.mode !== "windup" ||
    !config.warning.visible ||
    config.attack.windup <= 0 ||
    brain.remaining > (config.warning.duration ?? config.attack.windup)
  ) {
    clearWarning(view);
    return;
  }
  const area = enemyArea(enemy, arena),
    color = config.warning.color;
  const key = [area.shape, area.range, area.arc, area.radius, color].join(",");
  if (view.warningKey !== key) {
    clearWarning(view);
    const g = new T.Group();
    view.warning = g;
    view.warningKey = key;
    scene.add(g);
    if (area.shape === "sector") {
      g.add(sector(area.range, area.arc, color, 0.18));
      g.userData.fill = sector(area.range, area.arc, color, 0.4);
      g.add(g.userData.fill);
    } else {
      const strip = new T.Mesh(
        new T.PlaneGeometry(2 * area.radius, 1),
        flat(color, 0.3),
      );
      strip.geometry.rotateX(-Math.PI / 2);
      g.add(strip);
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
  } else {
    g.position.set(pose.x, 0.05, pose.z);
    g.userData.fill.scale.setScalar(
      clamp(1 - brain.remaining / config.attack.windup, 0.01, 1),
    );
  }
}
export function clearWarning(view) {
  if (view.warning) drop(view.warning);
  view.warning = null;
  view.warningKey = null;
}
