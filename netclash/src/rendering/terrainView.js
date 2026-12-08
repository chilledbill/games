// Cracked ground: the floor with bright jagged splits. Hole: black, hard rim.
import { T, scene, flat } from "./scene.js";
import { drop } from "./effects.js";
import { CELL } from "../world/terrain.js";

let group = null,
  shown = null,
  version = -1;

function lines(points, color) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  return new T.LineSegments(geometry, new T.LineBasicMaterial({ color }));
}
function plate(x, z, size, color, opacity, y) {
  const m = new T.Mesh(new T.PlaneGeometry(size, size), flat(color, opacity));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  return m;
}
// Splits running from near the middle to each edge, varied by position.
const SPLITS = [
  [[0, 0], [-0.18, 0.1], [-0.24, 0.3], [-0.45, 0.42]],
  [[0, 0], [0.16, 0.16], [0.12, 0.34], [0.28, 0.48]],
  [[0, 0], [0.22, -0.08], [0.3, -0.28], [0.48, -0.34]],
  [[0, 0], [-0.1, -0.2], [-0.3, -0.24], [-0.34, -0.48]],
  [[-0.18, 0.1], [-0.38, 0], [-0.48, 0.04]],
];
function cracks(cell, x, z) {
  const flip = (cell.i + cell.j) & 1 ? -1 : 1,
    points = [];
  for (const split of SPLITS)
    for (let n = 1; n < split.length; n++)
      for (const [u, v] of [split[n - 1], split[n]])
        // Two offset copies, so the split reads thicker than one pixel.
        points.push(x + u * flip * CELL, 0.035, z + v * CELL);
  const bold = points.map((v, i) => (i % 3 === 1 ? v : v + 0.035));
  return lines([...points, ...bold], 0xffb347);
}
export function drawTerrain(arena) {
  const terrain = arena.terrain;
  if (terrain === shown && terrain?.version === version) return;
  shown = terrain;
  version = terrain?.version;
  if (group) drop(group);
  group = null;
  if (!terrain?.cells.size) return;
  group = new T.Group();
  for (const cell of terrain.cells.values()) {
    const x = (cell.i + 0.5) * CELL,
      z = (cell.j + 0.5) * CELL,
      h = CELL / 2 - 0.04;
    if (cell.state === "cracked") {
      group.add(plate(x, z, CELL - 0.08, 0xffa14a, 0.16, 0.022), cracks(cell, x, z));
      continue;
    }
    group.add(
      plate(x, z, CELL, 0x000000, 1, 0.024),
      plate(x, z, CELL * 0.55, 0x0b1030, 1, 0.026),
      lines(
        [
          [-h, -h, h, -h],
          [h, -h, h, h],
          [h, h, -h, h],
          [-h, h, -h, -h],
        ].flatMap(([a, b, c, d]) => [x + a, 0.04, z + b, x + c, 0.04, z + d]),
        0xff5d8f,
      ),
    );
  }
  scene.add(group);
}
