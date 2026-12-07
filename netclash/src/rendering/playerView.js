import { T, scene, mat, flat, box } from "./scene.js";
import { clamp } from "../core/math.js";
const hero = new T.Group();
const body = new T.Group();
hero.add(body);
const suit = mat(0x2a7bff, 0.15),
  trim = mat(0x35e6ff, 0.6),
  skin = mat(0xffd7b0);
body.add(box(0.62, 0.62, 0.42, suit, 0, 0.72, 0));
body.add(box(0.44, 0.4, 0.4, skin, 0, 1.25, 0));
body.add(box(0.5, 0.18, 0.46, suit, 0, 1.48, 0));
body.add(box(0.36, 0.08, 0.05, trim, 0, 1.27, 0.22));
const legL = box(0.2, 0.42, 0.24, suit, -0.17, 0.21, 0),
  legR = box(0.2, 0.42, 0.24, suit, 0.17, 0.21, 0);
body.add(legL, legR);
const swordPivot = new T.Group();
swordPivot.position.set(0, 0.75, 0);
body.add(swordPivot);
swordPivot.add(
  box(0.18, 0.18, 0.18, skin, 0, 0, 0.45),
  box(0.1, 0.06, 1.1, trim, 0, 0, 1.05),
);
scene.add(hero);
const shadowRing = new T.Mesh(
  new T.RingGeometry(0.5, 0.62, 28),
  flat(0x35e6ff, 0.8),
);
shadowRing.rotation.x = -Math.PI / 2;
shadowRing.position.y = 0.03;
scene.add(shadowRing);
export function drawPlayer(P, moving) {
  hero.position.set(P.pose.x, 0, P.pose.z);
  hero.rotation.y = P.pose.a;
  shadowRing.position.set(P.pose.x, 0.03, P.pose.z);
  legL.position.z = moving ? Math.sin(P.walk) * 0.2 : 0;
  legR.position.z = -legL.position.z;
  if (P.atk) {
    const a = P.atk,
      k = clamp((a.t - a.c.hitTime * 0.4) / (a.c.hitTime * 1.3), 0, 1);
    swordPivot.rotation.y = a.c.from + (a.c.to - a.c.from) * k;
  } else swordPivot.rotation.y = -0.9;
  body.rotation.x = P.dashT > 0 ? 0.5 : 0;
  body.visible = !(P.inv > 0 && P.dashT <= 0 && Math.floor(P.inv * 14) % 2);
}
