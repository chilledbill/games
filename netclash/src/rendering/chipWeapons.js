// What the hero holds while a chip is in use, and how it moves.
import { T, mat, box } from "./scene.js";
import { chipColor } from "./chipFx.js";
import { clamp } from "../core/math.js";

const glowing = (id) => mat(chipColor[id], 0.9);

function blade(id, width, length) {
  const g = new T.Group();
  g.add(
    box(width, 0.07, length, glowing(id), 0, 0, 0.6 + length / 2),
    box(width * 0.35, 0.09, length * 0.95, mat(0xffffff, 1), 0, 0, 0.6 + length / 2),
    box(width * 0.7, 0.07, 0.25, glowing(id), 0, 0, 0.6 + length + 0.05),
  );
  return g;
}
function barrel(radius, length, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(
    new T.CylinderGeometry(radius, radius, length, 12),
    material,
  );
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function gun(id) {
  const g = new T.Group(),
    metal = mat(0x6f7f9e, 0.25);
  if (id === "vulcan1") {
    for (const [x, y] of [
      [0, 0.1],
      [-0.09, -0.06],
      [0.09, -0.06],
    ])
      g.add(barrel(0.06, 0.6, metal, x, y, 0.35));
    g.add(barrel(0.19, 0.16, glowing(id), 0, 0, 0.08));
  } else {
    const fat = id === "cannon" ? 0.2 : 0.15;
    g.add(
      barrel(fat, 0.65, metal, 0, 0, 0.3),
      barrel(fat * 1.35, 0.12, glowing(id), 0, 0, 0.64),
      barrel(fat * 1.15, 0.12, glowing(id), 0, 0, 0.02),
    );
  }
  return g;
}
// Adds one hidden model per chip to the hero.
export function createChipWeapons(body, swordPivot, plainBlade) {
  const models = {
    sword: blade("sword", 0.18, 1.25),
    widesword: blade("widesword", 0.46, 1.35),
    longsword: blade("longsword", 0.16, 2.6),
  };
  for (const m of Object.values(models)) swordPivot.add(m);
  for (const id of ["cannon", "airshot", "vulcan1", "spreader1"]) {
    models[id] = gun(id);
    models[id].position.set(0.24, 0.88, 0.28);
    body.add(models[id]);
  }
  models.minibomb = new T.Group();
  const bomb = new T.Mesh(new T.SphereGeometry(0.19, 12, 10), mat(0x2f3650));
  models.minibomb.add(bomb, box(0.08, 0.08, 0.08, glowing("minibomb"), 0, 0.22, 0));
  body.add(models.minibomb);
  for (const m of Object.values(models)) m.visible = false;

  // Returns true while a chip is posing the hero.
  return function pose(P, chips) {
    const use = P.chip ?? P.aim,
      id = use?.id,
      chip = id && chips[id];
    for (const [key, m] of Object.entries(models)) m.visible = key === id;
    swordPivot.visible = true;
    swordPivot.rotation.x = 0;
    plainBlade.visible = true;
    body.rotation.y = 0;
    if (!chip) return false;
    const since = P.chip ? P.chip.t - chip.windup : -1;
    if (chip.kind === "slash") {
      plainBlade.visible = false;
      // Most of the swing happens on the strike frame, so hit-freeze shows it.
      const k = clamp(0.75 + since / 0.36, 0, 1),
        done = since >= -1e-9;
      if (chip.shape === "rect") {
        swordPivot.rotation.y = 0;
        swordPivot.rotation.x = done ? -1.5 + 1.75 * k : -1.5;
      } else {
        swordPivot.rotation.y = done ? 2.3 - 4.6 * k : 2.3;
        body.rotation.y = done ? 0.45 - 0.9 * k : 0.45;
      }
    } else if (chip.kind === "shot") {
      swordPivot.visible = false;
      const shots = Math.min(chip.shots ?? 1, P.chip.fired),
        last = chip.windup + (shots - 1) * (chip.interval ?? 0),
        recoil = shots ? clamp(1 - (P.chip.t - last) / 0.12, 0, 1) : 0;
      models[id].position.z = 0.28 - recoil * 0.22;
      models[id].scale.setScalar(
        shots ? 1 + recoil * 0.2 : 1 + clamp(P.chip.t / chip.windup, 0, 1) * 0.15,
      );
      body.rotation.x = -recoil * 0.22;
    } else {
      // Bomb: raised overhead until it leaves the hand.
      models.minibomb.visible = since < 0;
      models.minibomb.position.set(0.34, since < 0 ? 1.75 : 1.2, -0.05);
      swordPivot.visible = false;
      body.rotation.x = since < 0 ? -0.25 : 0.3;
    }
    return true;
  };
}
