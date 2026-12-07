// Environment collision world for Relay Frontier.
//
// Pure JavaScript (no Three.js, no DOM). Built from the axis-aligned collider
// boxes each GLB stores in extras.colliders, transformed by the arena
// placements. This is the piece future player/enemy code should talk to.
//
//   walkable box  - its top face is a floor you can stand on
//   blocking box  - its volume stops movement and line of sight
//
// Every walkable box is also solid, so a character standing below a raised
// deck or floating step is blocked by it.

import { rotateXZ } from './layout.js';

export const DEFAULT_BODY = { radius: 0.3, height: 1.4, step: 0.35 };
const EPS = 1e-6;

// Collider entries for one placement, in world space.
export function placeColliders(placement, colliders) {
  const out = [];
  for (const box of colliders) {
    if (box.optionalPart && placement.dropOptional) continue;
    const [cx, cy, cz] = box.center;
    let [sx, sy, sz] = box.size;
    const [x, z] = rotateXZ(cx, cz, placement.turn);
    if (placement.turn % 2) [sx, sz] = [sz, sx];
    const centre = [placement.x + x, placement.y + cy, placement.z + z];
    out.push({
      role: box.role,
      piece: placement.piece,
      source: placement,
      min: [centre[0] - sx / 2, centre[1] - sy / 2, centre[2] - sz / 2],
      max: [centre[0] + sx / 2, centre[1] + sy / 2, centre[2] + sz / 2],
    });
  }
  return out;
}

export function createCollisionWorld(boxes, { bounds, body = DEFAULT_BODY, bucket = 2 } = {}) {
  // Uniform XZ hash so queries stay cheap as arenas grow.
  const grid = new Map();
  const key = (i, j) => i * 73856093 ^ j * 19349663;
  // Inserted boxes are shrunk by EPS, queries grown by EPS, so touching
  // boundaries are always found.
  const span = (lo, hi, grow) => {
    const i0 = Math.floor((lo + (grow ? -EPS : EPS)) / bucket);
    return [i0, Math.max(i0, Math.floor((hi + (grow ? EPS : -EPS)) / bucket))];
  };
  boxes.forEach((box, index) => {
    box.index = index;
    const [i0, i1] = span(box.min[0], box.max[0], false), [j0, j1] = span(box.min[2], box.max[2], false);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = key(i, j);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(box);
    }
  });
  function near(minX, minZ, maxX, maxZ) {
    const [i0, i1] = span(minX, maxX, true), [j0, j1] = span(minZ, maxZ, true), found = new Set();
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      for (const box of grid.get(key(i, j)) || []) found.add(box);
    }
    return found;
  }

  const walkable = boxes.filter(b => b.role === 'walkable');
  const blocking = boxes.filter(b => b.role === 'blocking');

  // Highest floor under (x, z) whose top is at or below maxY.
  function groundAt(x, z, maxY = Infinity) {
    let best = null;
    for (const box of near(x, z, x, z)) {
      if (box.role !== 'walkable') continue;
      if (x < box.min[0] - EPS || x > box.max[0] + EPS || z < box.min[2] - EPS || z > box.max[2] + EPS) continue;
      const top = box.max[1];
      if (top > maxY + EPS) continue;
      if (!best || top > best.y) best = { y: top, box };
    }
    return best;
  }

  // Does a vertical capsule-ish cylinder at feet height y hit anything solid?
  // The bottom `step` metres are ignored so small lips do not block.
  function hitAt(x, z, y, { radius = body.radius, height = body.height, step = body.step } = {}) {
    const lo = y + step, hi = y + height;
    for (const box of near(x - radius, z - radius, x + radius, z + radius)) {
      if (box.max[1] <= lo + EPS || box.min[1] >= hi - EPS) continue;
      const dx = Math.max(box.min[0] - x, 0, x - box.max[0]);
      const dz = Math.max(box.min[2] - z, 0, z - box.max[2]);
      if (dx * dx + dz * dz < radius * radius - EPS) return box;
    }
    return null;
  }

  // Full standing check: floor within `step` of y (or anywhere if y omitted)
  // and room for the body.
  function probe(x, z, y, opts = {}) {
    const step = opts.step ?? body.step;
    const ground = groundAt(x, z, y === undefined ? Infinity : y + step);
    if (!ground) return { ground: null, walkable: false, reason: 'void' };
    const hit = hitAt(x, z, ground.y, opts);
    return { ground, walkable: !hit, reason: hit ? 'blocked' : 'ok', blocker: hit };
  }

  // Segment test against blocking boxes (and solid decks). Heights are
  // world-space Y; use eye height for sight lines.
  function lineOfSight(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const cand = near(Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2]));
    for (const box of cand) {
      let t0 = 0, t1 = 1, hit = true;
      for (let k = 0; k < 3 && hit; k++) {
        if (Math.abs(d[k]) < EPS) { if (a[k] <= box.min[k] || a[k] >= box.max[k]) hit = false; continue; }
        let u = (box.min[k] - a[k]) / d[k], v = (box.max[k] - a[k]) / d[k];
        if (u > v) [u, v] = [v, u];
        t0 = Math.max(t0, u); t1 = Math.min(t1, v);
        if (t0 > t1) hit = false;
      }
      if (hit && t1 - t0 > EPS) return { clear: false, box };
    }
    return { clear: true };
  }

  // Flood fill on a sample grid from a start point, moving only between
  // standable samples whose floors differ by at most `step` (no jumping).
  // Returns the samples reached; gameplay can reuse this for spawn checks.
  function reachable(start, { spacing = 0.25, step = body.step, ...opts } = {}) {
    const first = probe(start.x, start.z, start.y);
    if (!first.walkable) return { start: first, points: [] };
    const seen = new Map(), queue = [[0, 0, first.ground.y]], points = [];
    seen.set('0,0', first.ground.y);
    for (let head = 0; head < queue.length; head++) {
      const [i, j, y] = queue[head];
      points.push({ x: start.x + i * spacing, z: start.z + j * spacing, y });
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj, k = ni + ',' + nj;
        if (seen.has(k)) continue;
        const x = start.x + ni * spacing, z = start.z + nj * spacing;
        if (bounds && (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ)) continue;
        const p = probe(x, z, y, { ...opts, step });
        if (!p.walkable || Math.abs(p.ground.y - y) > step + EPS) continue;
        seen.set(k, p.ground.y);
        queue.push([ni, nj, p.ground.y]);
      }
    }
    return { start: first, points };
  }

  return { boxes, walkable, blocking, bounds, body, groundAt, hitAt, probe, lineOfSight, reachable };
}
