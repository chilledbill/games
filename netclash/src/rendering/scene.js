import { HALF, pillars } from "../world/arena.js";
export const T = window.THREE;
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.prepend(renderer.domElement);
const scene = new T.Scene();
scene.background = new T.Color(0x070b18);
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const camOff = new T.Vector3(18, 14.7, 18); // true isometric angle
function resize() {
  const w = innerWidth,
    h = innerHeight,
    a = w / h;
  renderer.setSize(w, h, false);
  const vh = a < 1 ? Math.max(17, 11.5 / a) : 12.5;
  camera.top = vh / 2;
  camera.bottom = -vh / 2;
  camera.left = (-vh * a) / 2;
  camera.right = (vh * a) / 2;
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
  left: -18,
  right: 18,
  top: 18,
  bottom: -18,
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

const floor = new T.Mesh(
  new T.PlaneGeometry(HALF * 2, HALF * 2),
  mat(0x131c36),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const grid = new T.GridHelper(HALF * 2, 16, 0x2f6f9f, 0x24406b);
grid.position.y = 0.01;
scene.add(grid);
for (const [x, z, w, d] of [
  [0, -HALF, HALF * 2, 0.25],
  [0, HALF, HALF * 2, 0.25],
  [-HALF, 0, 0.25, HALF * 2],
  [HALF, 0, 0.25, HALF * 2],
])
  scene.add(box(w, 0.45, d, mat(0x35e6ff, 0.5), x, 0.22, z));
for (const { x, z } of pillars) {
  scene.add(box(1.3, 1.1, 1.3, mat(0x28365f), x, 0.55, z));
  scene.add(box(1.4, 0.12, 1.4, mat(0x7a5cff, 0.7), x, 1.16, z));
}

export { renderer, scene, camera, camOff, mat, flat, box };
