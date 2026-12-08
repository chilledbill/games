import { T, scene, mat, flat, box } from "./scene.js";
import { clamp } from "../core/math.js";
import { createChipWeapons } from "./chipWeapons.js";
const hero = new T.Group();
const body = new T.Group();
hero.add(body);
const suit = mat(0x2b2d3a, 0.2),
  jacket = mat(0x138f8a, 0.25),
  orange = mat(0xff8a1f, 0.45),
  white = mat(0xf2f2f2, 0.15),
  skin = mat(0x9a6240, 0.2),
  hair = mat(0x4a2a17, 0.2),
  gold = mat(0xffc83d, 0.6),
  eye = mat(0x16121a);

// Torso: bodysuit under a cropped, open jacket.
body.add(
  box(0.46, 0.5, 0.3, suit, 0, 0.8, 0),
  box(0.2, 0.3, 0.36, jacket, -0.19, 0.91, 0),
  box(0.2, 0.3, 0.36, jacket, 0.19, 0.91, 0),
  box(0.58, 0.3, 0.1, jacket, 0, 0.91, -0.15),
  box(0.48, 0.06, 0.32, orange, 0, 0.6, 0),
);

// Head with goggles pushed up on the forehead.
body.add(
  box(0.42, 0.4, 0.38, skin, 0, 1.31, 0),
  box(0.07, 0.07, 0.02, eye, -0.1, 1.31, 0.195),
  box(0.07, 0.07, 0.02, eye, 0.1, 1.31, 0.195),
  box(0.46, 0.12, 0.42, hair, 0, 1.55, -0.01),
  box(0.46, 0.26, 0.1, hair, 0, 1.4, -0.19),
  box(0.48, 0.05, 0.44, suit, 0, 1.47, 0),
  box(0.17, 0.11, 0.07, orange, -0.11, 1.48, 0.22),
  box(0.17, 0.11, 0.07, orange, 0.11, 1.48, 0.22),
);

// Dreadlocks: two jointed segments each, with a gold band at the joint.
function segment(radius, length, material, y) {
  const m = new T.Mesh(
    new T.CylinderGeometry(radius, radius, length, 7),
    material,
  );
  m.position.y = y;
  m.castShadow = true;
  return m;
}
const dreads = [
  [-0.2, 1.52, -0.08, -0.5],
  [-0.1, 1.57, -0.18, -0.2],
  [0.02, 1.59, -0.19, 0.03],
  [0.14, 1.56, -0.18, 0.25],
  [0.21, 1.5, -0.07, 0.5],
].map(([x, y, z, spread]) => {
  const root = new T.Group(),
    tip = new T.Group();
  root.position.set(x, y, z);
  root.rotation.z = spread;
  tip.position.y = -0.34;
  root.add(segment(0.065, 0.36, hair, -0.17), tip);
  tip.add(
    segment(0.075, 0.07, gold, 0),
    segment(0.055, 0.32, hair, -0.17),
  );
  body.add(root);
  return { root, tip };
});

// Legs swing from the hips: striped suit and high-top sneakers.
function leg(side) {
  const g = new T.Group();
  g.position.set(side * 0.14, 0.58, 0);
  g.add(
    box(0.18, 0.4, 0.2, suit, 0, -0.2, 0),
    box(0.03, 0.4, 0.07, orange, side * 0.095, -0.2, 0),
    box(0.22, 0.18, 0.24, white, 0, -0.45, 0),
    box(0.23, 0.07, 0.34, orange, 0, -0.545, 0.05),
    box(0.22, 0.08, 0.1, white, 0, -0.48, 0.16),
  );
  body.add(g);
  return g;
}
const legL = leg(-1),
  legR = leg(1);

// Free arm (the sword arm follows the swing pivot).
const armL = new T.Group();
armL.position.set(-0.36, 1.02, 0);
armL.rotation.z = -0.18;
armL.add(
  box(0.15, 0.26, 0.17, jacket, 0, -0.1, 0),
  box(0.12, 0.14, 0.13, skin, 0, -0.29, 0),
  box(0.16, 0.12, 0.17, suit, 0, -0.41, 0),
  box(0.12, 0.05, 0.13, skin, 0, -0.49, 0),
);
body.add(armL);

const swordPivot = new T.Group();
swordPivot.position.set(0, 0.8, 0);
body.add(swordPivot);
swordPivot.add(
  box(0.14, 0.14, 0.26, jacket, 0, 0.05, 0.28),
  box(0.18, 0.18, 0.16, suit, 0, 0, 0.45),
  box(0.2, 0.08, 0.08, skin, 0, 0, 0.52),
  box(0.26, 0.09, 0.07, white, 0, 0, 0.57),
);
const plainBlade = box(0.1, 0.06, 1.05, orange, 0, 0, 1.12);
swordPivot.add(plainBlade);
const poseChip = createChipWeapons(body, swordPivot, plainBlade);
scene.add(hero);
const shadowRing = new T.Mesh(
  new T.RingGeometry(0.5, 0.62, 28),
  flat(0xff8a1f, 0.8),
);
shadowRing.rotation.x = -Math.PI / 2;
shadowRing.position.y = 0.03;
scene.add(shadowRing);
export function drawPlayer(P, moving, chips) {
  hero.position.set(P.pose.x, 0, P.pose.z);
  hero.rotation.y = P.pose.a;
  shadowRing.position.set(P.pose.x, 0.03, P.pose.z);
  const stride = moving ? Math.sin(P.walk) : 0;
  legL.rotation.x = stride * 0.65;
  legR.rotation.x = -legL.rotation.x;
  armL.rotation.x = -stride * 0.6;
  // Hair trails behind when moving, further when dashing.
  const trail = P.dashT > 0 ? 1.2 : moving ? 0.6 : 0.15;
  dreads.forEach(({ root, tip }, i) => {
    const sway = moving ? Math.sin(P.walk + i * 1.3) * 0.12 : 0;
    root.rotation.x = trail + sway;
    tip.rotation.x = trail * 0.3 + sway;
  });
  if (P.atk) {
    const a = P.atk,
      k = clamp((a.t - a.c.hitTime * 0.4) / (a.c.hitTime * 1.3), 0, 1);
    swordPivot.rotation.y = a.c.from + (a.c.to - a.c.from) * k;
  } else swordPivot.rotation.y = -0.9;
  body.rotation.x = P.dashT > 0 ? 0.5 : 0;
  poseChip(P, chips);
  body.visible = !(P.inv > 0 && P.dashT <= 0 && Math.floor(P.inv * 14) % 2);
}
