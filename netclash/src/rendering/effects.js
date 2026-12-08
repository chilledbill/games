import { $ } from "../ui/dom.js";
import { T, scene, camera, box, flat } from "./scene.js";
import { rand } from "../core/math.js";
let parts = [],
  effects = [],
  nums = [];
export function number(pos, text, color, style = "") {
  const el = document.createElement("div");
  el.className = style ? `num ${style}` : "num";
  el.textContent = text;
  el.style.color = color;
  $("fx").appendChild(el);
  nums.push({
    el,
    p: new T.Vector3(pos.x + rand(-0.3, 0.3), 1.8, pos.z + rand(-0.3, 0.3)),
    t: style ? 0.9 : 0.7,
  });
}
const partGeo = new T.BoxGeometry(0.13, 0.13, 0.13);
export function burstParts(x, z, color, n) {
  for (let i = 0; i < n; i++) {
    const m = new T.Mesh(partGeo, new T.MeshBasicMaterial({ color }));
    m.position.set(x, 0.8, z);
    scene.add(m);
    parts.push({
      m,
      v: new T.Vector3(rand(-5, 5), rand(2, 7), rand(-5, 5)),
      t: rand(0.3, 0.6),
    });
  }
}
export function addEffect(mesh, life, grow = 0) {
  scene.add(mesh);
  effects.push({ m: mesh, t: life, life, grow, o: mesh.material.opacity });
}
export function sector(r, half, color, opacity, inner = 0) {
  const g = inner
    ? new T.RingGeometry(inner, r, 32, 1, -Math.PI / 2 - half, half * 2)
    : new T.CircleGeometry(r, 32, -Math.PI / 2 - half, half * 2);
  g.rotateX(-Math.PI / 2);
  return new T.Mesh(g, flat(color, opacity));
}
export function drop(m) {
  scene.remove(m);
  m.traverse((o) => {
    if (o.geometry && o.geometry !== partGeo) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
}
export function updateFx(dt) {
  for (const p of parts) {
    p.t -= dt;
    p.v.y -= 18 * dt;
    p.m.position.addScaledVector(p.v, dt);
    if (p.m.position.y < 0.07) {
      p.m.position.y = 0.07;
      p.v.multiplyScalar(0.5);
    }
  }
  parts = parts.filter((p) => {
    if (p.t <= 0) {
      drop(p.m);
      return false;
    }
    return true;
  });
  for (const f of effects) {
    f.t -= dt;
    const k = 1 - f.t / f.life;
    f.m.material.opacity = f.o * Math.max(0, 1 - k);
    if (f.grow) f.m.scale.setScalar(1 + k * f.grow);
  }
  effects = effects.filter((f) => {
    if (f.t <= 0) {
      drop(f.m);
      return false;
    }
    return true;
  });
  const v = new T.Vector3();
  for (const n of nums) {
    n.t -= dt;
    n.p.y += dt * 1.6;
    v.copy(n.p).project(camera);
    n.el.style.left = (v.x * 0.5 + 0.5) * innerWidth + "px";
    n.el.style.top = (-v.y * 0.5 + 0.5) * innerHeight + "px";
    n.el.style.opacity = Math.min(1, n.t * 3);
  }
  nums = nums.filter((n) => {
    if (n.t <= 0) {
      n.el.remove();
      return false;
    }
    return true;
  });
}

export function clearEffects() {
  for (const p of parts) drop(p.m);
  for (const f of effects) drop(f.m);
  for (const n of nums) n.el.remove();
  parts = [];
  effects = [];
  nums = [];
}
export const effectsByName = {
  number,
  particles: (p, color, count) => burstParts(p.x, p.z, color, count),
  slash(p, area, color, y, inner) {
    const mesh = sector(
      area.range,
      area.arc,
      color,
      y === 0.7 ? 0.75 : 0.55,
      area.range * inner,
    );
    mesh.position.set(p.x, y, p.z);
    mesh.rotation.y = p.a;
    addEffect(mesh, y === 0.7 ? 0.16 : 0.15);
  },
  ghost(p) {
    const ghost = box(0.55, 1.2, 0.35, flat(0x35e6ff, 0.35), p.x, 0.8, p.z);
    ghost.rotation.y = p.a;
    ghost.castShadow = false;
    addEffect(ghost, 0.18);
  },
  blast(p, radius) {
    const mesh = sector(radius, Math.PI, 0xffd24a, 0.75);
    mesh.position.set(p.x, 0.14, p.z);
    addEffect(mesh, 0.28);
  },
  rectFlash(p, area, color = 0xffffff) {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(area.halfWidth * 2, area.length),
      flat(color, 0.8),
    );
    mesh.geometry.rotateX(-Math.PI / 2);
    mesh.geometry.translate(0, 0, area.length / 2);
    mesh.position.set(p.x, 0.12, p.z);
    mesh.rotation.y = p.a;
    addEffect(mesh, 0.2);
  },
  dashGhost(p, color) {
    const ghost = box(0.55, 1.2, 0.35, flat(color, 0.3), p.x, 0.8, p.z);
    ghost.rotation.y = p.a;
    ghost.castShadow = false;
    addEffect(ghost, 0.16);
  },
  burst(p, range) {
    const ring = sector(1, Math.PI, 0xffd24a, 0.8, 0.75);
    ring.position.set(p.x, 0.5, p.z);
    addEffect(ring, 0.4, range);
  },
};
