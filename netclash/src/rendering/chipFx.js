// Battle chip spectacle: wind-up, firing, impacts and explosions.
import { $ } from "../ui/dom.js";
import { T, flat } from "./scene.js";
import { addEffect, burstParts, sector, number } from "./effects.js";
import { rand } from "../core/math.js";

export const chipColor = {
  cannon: 0xffd84a,
  sword: 0x5ff2ff,
  widesword: 0xffe45c,
  longsword: 0xff6fd8,
  minibomb: 0xff8a2a,
  airshot: 0xbfefff,
  vulcan1: 0xff9d3a,
  spreader1: 0xb98bff,
};
const WHITE = 0xffffff;

function glow(color, opacity) {
  const m = flat(color, opacity);
  m.blending = T.AdditiveBlending;
  return m;
}
// A flat ring on the ground (or at height `y`) that grows and fades.
function ring(x, y, z, radius, color, life, grow, thickness = 0.18) {
  const mesh = new T.Mesh(
    new T.RingGeometry(radius * (1 - thickness), radius, 40),
    glow(color, 0.9),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  addEffect(mesh, life, grow);
}
function ball(x, y, z, radius, color, life, grow, opacity = 0.85) {
  const mesh = new T.Mesh(
    new T.SphereGeometry(radius, 14, 10),
    glow(color, opacity),
  );
  mesh.position.set(x, y, z);
  addEffect(mesh, life, grow);
}
// Thin bright spikes radiating from a point.
function star(x, y, z, size, color, count, life) {
  for (let i = 0; i < count; i++) {
    const length = size * rand(0.6, 1.3);
    const geometry = new T.BoxGeometry(0.07, 0.07, length);
    geometry.translate(0, 0, length / 2 + 0.1);
    const mesh = new T.Mesh(geometry, glow(i % 3 ? color : WHITE, 0.95));
    mesh.position.set(x, y, z);
    mesh.rotation.order = "YXZ";
    mesh.rotation.y = (i / count) * Math.PI * 2 + rand(-0.3, 0.3);
    mesh.rotation.x = rand(-0.7, 0.2);
    addEffect(mesh, life, 0.7);
  }
}
let flashTimer = 0;
export function screenFlash(color, strength) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const el = $("flash");
  el.style.transition = "none";
  el.style.background = "#" + color.toString(16).padStart(6, "0");
  el.style.opacity = strength;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    el.style.transition = "opacity 0.18s";
    el.style.opacity = 0;
  }, 30);
}

export function chipStart(pose, id) {
  const color = chipColor[id];
  ring(pose.x, 0.1, pose.z, 1.3, color, 0.22, -0.7);
  ball(pose.x, 0.9, pose.z, 0.55, color, 0.16, 0.5, 0.35);
}
export function chipCall(pose, name, damage) {
  number(
    { x: pose.x - 0.9, z: pose.z - 0.9 },
    `${name} ${damage}`,
    "#ffffff",
    "chipCall",
  );
}
const point = (pose, distance) => ({
  x: pose.x + Math.sin(pose.a) * distance,
  z: pose.z + Math.cos(pose.a) * distance,
});
function muzzle(pose, color, size) {
  const at = point(pose, 0.95);
  ball(at.x, 0.9, at.z, size * 0.5, WHITE, 0.08, 0.6);
  ball(at.x, 0.9, at.z, size, color, 0.13, 0.9, 0.7);
  star(at.x, 0.9, at.z, size * 2, color, 6, 0.12);
}
function arc(pose, range, half, color, y, inner, opacity, life) {
  const mesh = sector(range, half, color, opacity, range * inner);
  mesh.material.blending = T.AdditiveBlending;
  mesh.position.set(pose.x, y, pose.z);
  mesh.rotation.y = pose.a;
  addEffect(mesh, life, 0.08);
}
// `area` is the exact shape that was tested for hits.
function slash(pose, area, color) {
  if (area.shape === "rect") {
    for (const [width, tint, opacity, life] of [
      [area.halfWidth * 2, color, 0.55, 0.3],
      [area.halfWidth * 0.7, WHITE, 0.95, 0.18],
    ]) {
      const geometry = new T.BoxGeometry(width, 0.05, area.length);
      geometry.translate(0, 0, area.length / 2);
      const mesh = new T.Mesh(geometry, glow(tint, opacity));
      mesh.position.set(pose.x, tint === WHITE ? 0.95 : 0.7, pose.z);
      mesh.rotation.y = pose.a;
      addEffect(mesh, life);
    }
  } else {
    arc(pose, area.range, area.arc, color, 0.75, 0.35, 0.75, 0.28);
    arc(pose, area.range, area.arc, WHITE, 0.82, 0.82, 0.95, 0.18);
    arc(pose, area.range, area.arc, color, 0.12, 0.1, 0.3, 0.34);
  }
  const reach = area.shape === "rect" ? area.length : area.range;
  for (let i = 1; i <= 4; i++) {
    const at = point(pose, (reach * i) / 4);
    burstParts(at.x, at.z, color, 3);
  }
}
export function chipFire(pose, id, area, index = 0) {
  const color = chipColor[id];
  if (area) slash(pose, area, color);
  else if (id === "minibomb") ring(pose.x, 0.1, pose.z, 0.7, color, 0.2, 0.8);
  else if (id === "vulcan1") {
    muzzle(pose, color, 0.22);
    const at = point(pose, 0.3);
    burstParts(at.x, at.z, 0xffe9a8, 2); // ejected casings
  } else {
    muzzle(pose, color, id === "cannon" ? 0.5 : 0.36);
    ring(pose.x, 0.1, pose.z, 0.6, color, 0.2, 1.4);
    if (id === "airshot")
      for (let i = 1; i <= 3; i++) {
        const at = point(pose, i * 1.1);
        ring(at.x, 0.9, at.z, 0.25 + i * 0.12, color, 0.1 + i * 0.05, 1);
      }
  }
}
export function chipHit(pose, id, damage, killed) {
  const color = chipColor[id],
    heavy = damage >= 40;
  ball(pose.x, 0.9, pose.z, heavy ? 0.5 : 0.28, WHITE, 0.1, 0.8);
  star(pose.x, 0.9, pose.z, heavy ? 1.3 : 0.7, color, heavy ? 10 : 5, 0.2);
  ring(pose.x, 0.1, pose.z, heavy ? 0.9 : 0.55, color, 0.25, 1.5);
  burstParts(pose.x, pose.z, color, heavy ? 14 : 5);
  if (damage >= 80) screenFlash(color, 0.22);
  if (killed) {
    burstParts(pose.x, pose.z, WHITE, 18);
    ring(pose.x, 0.9, pose.z, 0.6, WHITE, 0.35, 3);
    ball(pose.x, 0.9, pose.z, 0.5, color, 0.3, 2.2, 0.6);
  }
}
export function explosion(at, radius, id) {
  const color = chipColor[id];
  ball(at.x, 0.4, at.z, radius * 0.45, WHITE, 0.12, 1);
  ball(at.x, 0.4, at.z, radius * 0.65, color, 0.35, 0.6, 0.65);
  ring(at.x, 0.15, at.z, radius, color, 0.4, 0.35, 0.28);
  ring(at.x, 0.18, at.z, radius * 0.5, WHITE, 0.25, 1.4);
  star(at.x, 0.5, at.z, radius, color, 12, 0.25);
  burstParts(at.x, at.z, color, 18);
  burstParts(at.x, at.z, 0x4a4f66, 8); // debris
  screenFlash(color, 0.14);
}
