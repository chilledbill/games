import { T, scene, mat, flat, box } from "./scene.js";
import { clamp } from "../core/math.js";

const hero = new T.Group();
const body = new T.Group();
hero.add(body);

// Chunky silhouettes and bright accents remain legible at the arena camera scale.
const suit = mat(0x303542),
  helmet = mat(0x414854),
  teal = mat(0x19b6ad, 0.12),
  darkTeal = mat(0x11716f),
  orange = mat(0xff862b, 0.24),
  blade = mat(0xff761b, 0.8),
  gold = mat(0xffc34b, 0.12),
  skin = mat(0xad714b),
  hair = mat(0x64371f),
  hairLight = mat(0x925434),
  white = mat(0xf4f1df),
  dark = mat(0x20242e);

function group(parent, x, y, z) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function ellipsoid(parent, m, x, y, z, rx, ry, rz) {
  const mesh = new T.Mesh(new T.SphereGeometry(1, 10, 8), m);
  mesh.position.set(x, y, z);
  mesh.scale.set(rx, ry, rz);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function cylinder(parent, m, x, y, z, radius, length) {
  const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, length, 8), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// Bodysuit, cropped open jacket, and a high-contrast waist stripe.
body.add(
  box(0.48, 0.52, 0.33, suit, 0, 0.71, 0),
  box(0.56, 0.29, 0.38, teal, 0, 0.87, -0.025),
  box(0.15, 0.30, 0.05, dark, 0, 0.87, 0.19),
  box(0.06, 0.29, 0.035, orange, 0, 0.87, 0.225),
  box(0.48, 0.07, 0.37, darkTeal, 0, 0.71, 0),
  box(0.49, 0.065, 0.35, orange, 0, 0.56, 0),
);
for (const side of [-1, 1]) {
  body.add(box(0.07, 0.27, 0.07, darkTeal, side * 0.14, 0.88, 0.19));
}

// Head: rounded sports helmet, exposed lower face, and orange goggles.
const head = group(body, 0, 1.27, 0);
ellipsoid(head, skin, 0, -0.055, 0.055, 0.235, 0.235, 0.225);
ellipsoid(head, helmet, 0, 0.065, -0.015, 0.30, 0.265, 0.28);
ellipsoid(head, dark, 0, 0.015, 0, 0.303, 0.066, 0.284);
head.add(box(0.15, 0.027, 0.025, hair, 0, -0.16, 0.266));
for (const side of [-1, 1]) {
  ellipsoid(head, dark, side * 0.13, 0.015, 0.251, 0.133, 0.104, 0.072);
  ellipsoid(head, orange, side * 0.13, 0.015, 0.293, 0.108, 0.078, 0.043);
  head.add(box(0.08, 0.018, 0.016, gold, side * 0.13, 0.041, 0.332));
}
head.add(box(0.075, 0.045, 0.055, dark, 0, 0.015, 0.285));
head.add(box(0.075, 0.045, 0.09, orange, 0, 0.302, -0.045));

// Individual locks pivot at the back of the helmet. The gold bands are
// geometry on each lock, so they follow its motion without textures.
const locks = [];
for (let i = 0; i < 5; i++) {
  const x = (i - 2) * 0.095;
  const lock = group(head, x, 0.075 - Math.abs(i - 2) * 0.022, -0.232);
  const length = 0.38 + (2 - Math.abs(i - 2)) * 0.055;
  cylinder(lock, i % 2 ? hairLight : hair, 0, -length / 2, 0, 0.058, length);
  ellipsoid(lock, hair, 0, -length, 0, 0.058, 0.055, 0.058);
  cylinder(lock, gold, 0, -length * 0.72, 0, 0.063, 0.052);
  lock.rotation.z = (i - 2) * 0.12;
  locks.push(lock);
}

// Legs rotate at the hips. Shoes are broad, with orange soles and white uppers.
function makeLeg(x) {
  const leg = group(body, x, 0.48, 0);
  leg.add(
    box(0.19, 0.34, 0.22, suit, 0, -0.17, 0),
    box(0.055, 0.27, 0.045, orange, 0, -0.14, 0.122),
    box(0.225, 0.20, 0.27, white, 0, -0.32, 0.018),
    box(0.245, 0.13, 0.35, white, 0, -0.395, 0.065),
    box(0.255, 0.065, 0.36, orange, 0, -0.447, 0.065),
    box(0.22, 0.065, 0.055, orange, 0, -0.35, 0.225),
  );
  return leg;
}
const legL = makeLeg(-0.145), legR = makeLeg(0.145);
const freeArm = group(body, 0.32, 0.91, 0);
freeArm.add(
  box(0.19, 0.20, 0.23, teal, 0, -0.09, 0),
  box(0.15, 0.19, 0.17, suit, 0, -0.25, 0),
  box(0.19, 0.13, 0.18, dark, 0, -0.37, 0),
  box(0.15, 0.065, 0.15, skin, 0, -0.435, 0.01),
  box(0.16, 0.045, 0.18, orange, 0, -0.315, 0),
);

// Original pivot, blade dimensions, and animation timing are retained.
const swordPivot = new T.Group();
swordPivot.position.set(0, 0.75, 0);
body.add(swordPivot);
swordPivot.add(
  box(0.17, 0.18, 0.24, teal, 0, 0.035, 0.20),
  box(0.15, 0.15, 0.16, suit, 0, 0, 0.33),
  box(0.18, 0.18, 0.18, dark, 0, 0, 0.45),
  box(0.13, 0.065, 0.12, skin, 0, 0.07, 0.45),
  box(0.28, 0.09, 0.08, gold, 0, 0, 0.53),
  box(0.1, 0.06, 1.1, blade, 0, 0, 1.05),
  box(0.035, 0.012, 1.02, gold, 0, 0.035, 1.05),
);
scene.add(hero);
const shadowRing = new T.Mesh(
  new T.RingGeometry(0.5, 0.62, 28),
  flat(0xff862b, 0.8),
);
shadowRing.rotation.x = -Math.PI / 2;
shadowRing.position.y = 0.03;
scene.add(shadowRing);

export function drawPlayer(P, moving) {
  hero.position.set(P.pose.x, 0, P.pose.z);
  hero.rotation.y = P.pose.a;
  shadowRing.position.set(P.pose.x, 0.03, P.pose.z);
  const dashing = P.dashT > 0;
  const stride = moving && !dashing ? Math.sin(P.walk) : 0;
  legL.rotation.x = dashing ? -0.38 : stride * 0.55;
  legR.rotation.x = dashing ? 0.42 : -stride * 0.55;
  freeArm.rotation.x = dashing ? 0.65 : stride * 0.55;
  for (let i = 0; i < locks.length; i++) {
    locks[i].rotation.x = dashing
      ? 1.30
      : moving
        ? 0.78 + Math.sin(P.walk + i * 0.7) * 0.12
        : 0.20;
  }
  if (P.atk) {
    const a = P.atk,
      k = clamp((a.t - a.c.hitTime * 0.4) / (a.c.hitTime * 1.3), 0, 1);
    swordPivot.rotation.y = a.c.from + (a.c.to - a.c.from) * k;
  } else swordPivot.rotation.y = -0.9;
  body.rotation.x = P.dashT > 0 ? 0.5 : 0;
  body.visible = !(P.inv > 0 && P.dashT <= 0 && Math.floor(P.inv * 14) % 2);
}
