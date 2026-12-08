import { defaultArena } from "../world/arena.js";
export const T = window.THREE;
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);
const scene = new T.Scene();
scene.background = new T.Color(0x070b18);
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const camOff = new T.Vector3(18, 14.7, 18); // true isometric angle
// Pixels covered by the lab drawer (right) or sheet (top).
let insetRight = 0,
  insetTop = 0;
export function setViewInset(right, top = 0) {
  insetRight = right;
  insetTop = top;
  resize();
}
function resize() {
  const w = innerWidth,
    h = innerHeight,
    a = w / h;
  renderer.setSize(w, h, false);
  const vh = a < 1 ? Math.max(17, 11.5 / a) : 12.5;
  const shift = (insetRight / 2 / w) * vh * a,
    lift = (insetTop / 2 / h) * vh;
  camera.top = vh / 2 + lift;
  camera.bottom = -vh / 2 + lift;
  camera.left = (-vh * a) / 2 + shift;
  camera.right = (vh * a) / 2 + shift;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

scene.add(new T.HemisphereLight(0x9fc4ff, 0x1a1030, 0.85));
const sun = new T.DirectionalLight(0xffffff, 0.75);
sun.position.set(6, 14, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, {
  left: -28,
  right: 28,
  top: 28,
  bottom: -28,
});
scene.add(sun);

const mat = (c, e = 0) =>
  new T.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: e });
const flat = (c, o = 1) =>
  new T.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity: o,
    depthWrite: false,
    side: T.DoubleSide,
  });
function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const b = new T.Mesh(new T.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  b.castShadow = true;
  return b;
}

let builtArena = null,
  arenaGroup = null;
export function buildArena(arena) {
  if (arena === builtArena) return;
  builtArena = arena;
  if (arenaGroup) {
    scene.remove(arenaGroup);
    arenaGroup.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }
  arenaGroup = new T.Group();
  scene.add(arenaGroup);
  const { halfX, halfZ, pillars } = arena;
  const floor = new T.Mesh(
    new T.PlaneGeometry(halfX * 2, halfZ * 2),
    mat(0x131c36),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  arenaGroup.add(floor);
  // 1.5-unit cells measured from the centre, so tuning distances stay readable.
  const lines = [];
  for (let x = -Math.floor(halfX / 1.5) * 1.5; x <= halfX; x += 1.5)
    lines.push(x, 0, -halfZ, x, 0, halfZ);
  for (let z = -Math.floor(halfZ / 1.5) * 1.5; z <= halfZ; z += 1.5)
    lines.push(-halfX, 0, z, halfX, 0, z);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(lines, 3));
  const grid = new T.LineSegments(
    geometry,
    new T.LineBasicMaterial({ color: 0x24406b }),
  );
  grid.position.y = 0.01;
  arenaGroup.add(grid);
  for (const [x, z, w, d] of [
    [0, -halfZ, halfX * 2, 0.25],
    [0, halfZ, halfX * 2, 0.25],
    [-halfX, 0, 0.25, halfZ * 2],
    [halfX, 0, 0.25, halfZ * 2],
  ])
    arenaGroup.add(box(w, 0.45, d, mat(0x35e6ff, 0.5), x, 0.22, z));
  for (const { x, z } of pillars) {
    arenaGroup.add(box(1.3, 1.1, 1.3, mat(0x28365f), x, 0.55, z));
    arenaGroup.add(box(1.4, 0.12, 1.4, mat(0x7a5cff, 0.7), x, 1.16, z));
  }
}
buildArena(defaultArena);

export { renderer, scene, camera, camOff, mat, flat, box };
