// A walking diving bell that swings an anchor on a chain. Each attack has its
// own windup pose: anchor overhead, twisted back, whole body up, or whirling.
import { T, mat, box } from "../scene.js";

const iron = () => mat(0x6d7890, 0.18),
  brass = () => mat(0xe0b45a, 0.3),
  dark = () => mat(0x2a2f40, 0.1);

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
// Origin at the ring, shank hanging down.
export function buildAnchor() {
  const g = new T.Group(),
    m = iron();
  const arms = mesh(new T.TorusGeometry(0.3, 0.07, 8, 16, Math.PI), m, 0, -0.62, 0);
  arms.rotation.z = Math.PI;
  g.add(
    mesh(new T.TorusGeometry(0.1, 0.035, 8, 14), m),
    box(0.12, 0.84, 0.12, m, 0, -0.5, 0),
    box(0.46, 0.09, 0.09, m, 0, -0.22, 0),
    arms,
  );
  for (const side of [-1, 1]) {
    const fluke = mesh(new T.ConeGeometry(0.12, 0.24, 4), m, side * 0.3, -0.54, 0);
    fluke.rotation.z = side * -0.35;
    g.add(fluke);
  }
  return g;
}
export const barHeight = 2.1;
export function build(inner, m) {
  const body = new T.Group();
  const profile = [
    [0.001, 0.3],
    [0.6, 0.32],
    [0.6, 0.46],
    [0.49, 0.58],
    [0.46, 1.12],
    [0.38, 1.38],
    [0.22, 1.53],
    [0.001, 1.58],
  ].map(([x, y]) => new T.Vector2(x, y));
  body.add(mesh(new T.LatheGeometry(profile, 20), m));
  const band = (radius, y, material) => {
    const ring = mesh(new T.TorusGeometry(radius, 0.04, 6, 28), material, 0, y, 0);
    ring.rotation.x = Math.PI / 2;
    return ring;
  };
  const gold = brass();
  body.add(band(0.6, 0.4, gold), band(0.49, 0.72, gold));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    body.add(box(0.06, 0.06, 0.06, gold, Math.sin(a) * 0.52, 0.58, Math.cos(a) * 0.52));
  }
  // The porthole is its face; it brightens as an attack is committed.
  const glass = mat(0x4fe8d0, 0.8);
  const lens = mesh(new T.CircleGeometry(0.17, 20), glass, 0, 1.07, 0.485);
  body.add(
    lens,
    mesh(new T.TorusGeometry(0.19, 0.045, 8, 24), gold, 0, 1.07, 0.48),
    box(0.02, 0.36, 0.02, dark(), 0, 1.07, 0.5),
    mesh(new T.TorusGeometry(0.13, 0.04, 8, 16), gold, 0, 1.66, 0),
  );
  const legs = [-1, 1].map((side) => {
    const leg = new T.Group();
    leg.position.x = side * 0.28;
    leg.add(
      box(0.18, 0.28, 0.2, dark(), 0, 0.2, 0),
      box(0.28, 0.12, 0.4, iron(), 0, 0.06, 0.06),
    );
    return leg;
  });
  const anchor = buildAnchor();
  anchor.position.set(0.74, 0.95, 0.05);
  const link = new T.TorusGeometry(0.06, 0.018, 6, 10);
  const chainMat = iron();
  const chain = Array.from({ length: 7 }, (_, i) => {
    const l = mesh(link.clone(), chainMat);
    l.rotation.y = i % 2 ? Math.PI / 2 : 0;
    return l;
  });
  inner.add(body, ...legs, anchor, ...chain);
  return { body, legs, anchor, chain, glass };
}
const REST = { pos: [0.74, 0.95, 0.05], rot: [0, 0, 0], lean: 0, twist: 0, lift: 0, squash: 1 };
function pose(enemy) {
  const { brain, config } = enemy,
    { mode, attack, clock } = brain;
  if (brain.winding?.()) {
    const spec = config[attack],
      aimed = mode === "aim" ? spec.windup - Math.min(spec.aim, spec.windup) : 0,
      k = Math.max(0, Math.min(1, 1 - (brain.remaining + aimed) / spec.windup));
    if (attack === "shockwave")
      return { pos: [0, 1.9, -0.1], rot: [Math.PI, 0, 0], lean: -0.3 };
    if (attack === "swing")
      return { pos: [0.9, 0.8, -0.65], rot: [1.1, 0, 0.5], twist: -1.2 };
    if (attack === "slam")
      return {
        pos: [0.7, 1.5, 0],
        rot: [0, 0, 1],
        lift: Math.sin(k * Math.PI * 0.5) * 0.85,
        squash: 1 + 0.15 * k,
      };
    const spin = clock * (10 + 14 * k);
    return {
      pos: [Math.sin(spin) * 0.8, 2, Math.cos(spin) * 0.8],
      rot: [0, spin, 1.5],
      lean: -0.15,
    };
  }
  if (mode === "recover") {
    if (attack === "shockwave")
      return { pos: [0, 0.2, 0.55], rot: [-1.5, 0, 0], lean: 0.35 };
    if (attack === "swing")
      return { pos: [-0.75, 0.55, 0.75], rot: [-1, 0, -0.8], twist: 1.1, lean: 0.2 };
    if (attack === "slam") return { squash: 0.78 };
    return { lean: 0.3 };
  }
  return {};
}
export function animate(parts, enemy) {
  const { brain } = enemy,
    target = { ...REST, ...pose(enemy) },
    walking = brain.mode === "walk",
    step = brain.clock * 6,
    ease = brain.mode === "recover" ? 0.55 : 0.28;
  const { body, legs, anchor, chain, glass } = parts;
  const near = (from, to) => from + (to - from) * ease;
  ["x", "y", "z"].forEach((axis, i) => {
    anchor.position[axis] = near(anchor.position[axis], target.pos[i]);
    // A spinning anchor tracks exactly; otherwise ease into the pose.
    anchor.rotation[axis] =
      brain.winding?.() && brain.attack === "throw"
        ? target.rot[i]
        : near(anchor.rotation[axis], target.rot[i]);
  });
  body.rotation.x = near(body.rotation.x, target.lean);
  body.rotation.y = near(body.rotation.y, target.twist);
  body.rotation.z = walking ? Math.sin(step) * 0.08 : near(body.rotation.z, 0);
  body.position.y = near(body.position.y, target.lift) + (walking ? Math.abs(Math.sin(step)) * 0.02 : 0);
  body.scale.y = near(body.scale.y, target.squash);
  legs.forEach((leg, i) => {
    leg.position.y = walking ? Math.max(0, Math.sin(step + i * Math.PI)) * 0.14 : near(leg.position.y, target.lift);
  });
  glass.emissive.setHex(
    brain.mode === "commit" ? 0xffffff : brain.winding?.() ? 0xff7a3c : 0x4fe8d0,
  );
  anchor.visible = !(brain.thrown && !brain.thrown.destroyed);
  const top = { x: 0, y: 1.68 * body.scale.y + body.position.y, z: 0 };
  chain.forEach((link, i) => {
    const t = (i + 1) / (chain.length + 1);
    link.visible = anchor.visible;
    link.position.set(
      top.x + (anchor.position.x - top.x) * t,
      top.y + (anchor.position.y - top.y) * t - Math.sin(t * Math.PI) * 0.12,
      top.z + (anchor.position.z - top.z) * t,
    );
  });
}
