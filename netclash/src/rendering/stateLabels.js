import { $ } from "../ui/dom.js";
import { T, camera } from "./scene.js";
const labels = [],
  point = new T.Vector3();
export function drawStateLabels(game) {
  const enemies = game.lab?.states ? game.enemies : [];
  enemies.forEach((e, i) => {
    let el = labels[i];
    if (!el) {
      el = labels[i] = document.createElement("div");
      el.className = "state";
      $("states").appendChild(el);
    }
    const { mode, remaining } = e.brain;
    const timer = remaining > 0 ? ` ${remaining.toFixed(2)}s` : "";
    el.textContent = `${e.type} · ${mode}${timer}`;
    point
      .set(e.pose.x, 2.3 * (e.collider.radius / 0.45), e.pose.z)
      .project(camera);
    el.style.left = (point.x * 0.5 + 0.5) * innerWidth + "px";
    el.style.top = (-point.y * 0.5 + 0.5) * innerHeight + "px";
    el.hidden = false;
  });
  for (let i = enemies.length; i < labels.length; i++) labels[i].hidden = true;
}
