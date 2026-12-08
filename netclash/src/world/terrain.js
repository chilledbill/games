// Destructible ground, reusable by any enemy. Invisible square cells (matching
// the floor lines) are normal, cracked or a hole. Movement stays free.
export const CELL = 1.5;
export const FEET = 0.3; // how close a body's centre may come to a hole
const NEXT = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const key = (i, j) => i + "," + j;
const index = (v) => Math.floor(v / CELL);
// Distance from a point to a cell's square; 0 inside it.
const gap = (x, z, i, j) =>
  Math.hypot(
    Math.max(i * CELL - x, 0, x - (i + 1) * CELL),
    Math.max(j * CELL - z, 0, z - (j + 1) * CELL),
  );

export class Terrain {
  version = 0; // bumps on every change, for the renderer
  cells = new Map(); // only cracked cells and holes are stored
  constructor(arena) {
    this.arena = arena;
  }
  reset() {
    this.cells.clear();
    this.version++;
  }
  state(x, z) {
    return this.cells.get(key(index(x), index(z)))?.state ?? "normal";
  }
  count(state) {
    return [...this.cells.values()].filter((c) => !state || c.state === state)
      .length;
  }
  set(i, j, state) {
    this.cells.set(key(i, j), { i, j, state, stepped: false });
    this.version++;
  }
  holes() {
    return [...this.cells.values()].filter((c) => c.state === "hole");
  }
  // Whole cells clear of pillars: the ones that count as ways through.
  walkable(i, j) {
    const { halfX, halfZ, pillars } = this.arena;
    return (
      i * CELL >= -halfX - 1e-9 &&
      (i + 1) * CELL <= halfX + 1e-9 &&
      j * CELL >= -halfZ - 1e-9 &&
      (j + 1) * CELL <= halfZ + 1e-9 &&
      !pillars.some((p) => gap(p.x, p.z, i, j) < p.r)
    );
  }
  // A full cell of ground stays whole along every wall and all round every
  // pillar, so the odd-shaped space beside them is never cut off.
  breakable(i, j) {
    const { halfX, halfZ } = this.arena;
    if (
      Math.min(i * CELL + halfX, halfX - (i + 1) * CELL) < CELL - 1e-9 ||
      Math.min(j * CELL + halfZ, halfZ - (j + 1) * CELL) < CELL - 1e-9
    )
      return false;
    return [-1, 0, 1].every((di) =>
      [-1, 0, 1].every((dj) => this.walkable(i + di, j + dj)),
    );
  }
  // Even if every damaged cell collapses, the remaining ground stays in one
  // piece and each cracked cell still touches it, so nobody can be sealed in.
  safeToDamage(i, j) {
    const lost = new Set([...this.cells.keys(), key(i, j)]);
    const free = new Set();
    const nx = Math.ceil(this.arena.halfX / CELL),
      nz = Math.ceil(this.arena.halfZ / CELL);
    for (let a = -nx; a < nx; a++)
      for (let b = -nz; b < nz; b++)
        if (this.walkable(a, b) && !lost.has(key(a, b))) free.add(key(a, b));
    const around = (k) => {
      const [a, b] = k.split(",").map(Number);
      return NEXT.map(([da, db]) => key(a + da, b + db));
    };
    if (![...lost].every((k) => around(k).some((n) => free.has(n))))
      return false;
    const seen = new Set([free.values().next().value]);
    for (const k of seen)
      for (const n of around(k)) if (free.has(n)) seen.add(n);
    return seen.size === free.size;
  }
  // Cracks up to `amount` cells nearest `centre`, never exceeding `limit` in all.
  crack(centre, radius, amount, limit) {
    const found = [],
      span = Math.ceil(radius / CELL) + 1;
    for (let i = index(centre.x) - span; i <= index(centre.x) + span; i++)
      for (let j = index(centre.z) - span; j <= index(centre.z) + span; j++) {
        const distance = Math.hypot(
          (i + 0.5) * CELL - centre.x,
          (j + 0.5) * CELL - centre.z,
        );
        if (distance <= radius) found.push({ i, j, distance });
      }
    found.sort((a, b) => a.distance - b.distance);
    const done = [];
    for (const { i, j } of found) {
      if (done.length >= amount || this.cells.size >= limit) break;
      if (this.cells.has(key(i, j)) || !this.breakable(i, j)) continue;
      if (!this.safeToDamage(i, j)) continue;
      this.set(i, j, "cracked");
      done.push({ x: (i + 0.5) * CELL, z: (j + 0.5) * CELL });
    }
    return done;
  }
  // A cracked cell collapses once the player has stood on it and stepped off.
  update(pose) {
    const collapsed = [];
    for (const cell of this.cells.values()) {
      if (cell.state !== "cracked") continue;
      const away = gap(pose.x, pose.z, cell.i, cell.j);
      if (away === 0) cell.stepped = true;
      else if (cell.stepped && away >= FEET) {
        cell.state = "hole";
        this.version++;
        collapsed.push({
          x: (cell.i + 0.5) * CELL,
          z: (cell.j + 0.5) * CELL,
        });
      }
    }
    return collapsed;
  }
  // The closest comfortable spot on a cell that is not a hole.
  rescue(o) {
    let best = null;
    const at = [index(o.x), index(o.z)];
    for (let ring = 1; ring <= 6 && !best; ring++)
      for (let i = at[0] - ring; i <= at[0] + ring; i++)
        for (let j = at[1] - ring; j <= at[1] + ring; j++) {
          if (this.cells.get(key(i, j))?.state === "hole") continue;
          if (!this.walkable(i, j)) continue;
          const x = Math.max(i * CELL + FEET, Math.min((i + 1) * CELL - FEET, o.x)),
            z = Math.max(j * CELL + FEET, Math.min((j + 1) * CELL - FEET, o.z)),
            d = Math.hypot(o.x - x, o.z - z);
          if (!best || d < best.d) best = { x, z, d };
        }
    if (best) Object.assign(o, { x: best.x, z: best.z });
  }
  // Keeps a body out of holes.
  push(o) {
    if (this.state(o.x, o.z) === "hole") this.rescue(o);
    const holes = this.holes();
    for (let pass = 0; pass < 2; pass++)
      for (const { i, j } of holes) {
        const x0 = i * CELL,
          x1 = x0 + CELL,
          z0 = j * CELL,
          z1 = z0 + CELL;
        const nx = Math.max(x0, Math.min(x1, o.x)),
          nz = Math.max(z0, Math.min(z1, o.z)),
          d = Math.hypot(o.x - nx, o.z - nz);
        if (d >= FEET - 1e-9) continue;
        if (d <= 1e-6) {
          this.rescue(o); // exactly on a hole's edge
          continue;
        }
        o.x = nx + ((o.x - nx) / d) * FEET;
        o.z = nz + ((o.z - nz) / d) * FEET;
      }
    if (this.state(o.x, o.z) === "hole") this.rescue(o);
  }
  // How far a corridor from (x, z) along `a` runs before touching a hole.
  // Holes wholly behind `from` are ignored.
  reach(x, z, a, halfWidth, from = 0) {
    const dx = Math.sin(a),
      dz = Math.cos(a);
    let nearest = Infinity;
    for (const { i, j } of this.holes()) {
      // The cell as (along, side) corners, clipped to the corridor.
      let shape = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ].map(([u, v]) => {
        const px = u * CELL - x,
          pz = v * CELL - z;
        return [px * dx + pz * dz, px * dz - pz * dx];
      });
      for (const sign of [1, -1]) shape = clip(shape, sign, halfWidth);
      if (!shape.length) continue;
      const along = shape.map((p) => p[0]);
      if (Math.max(...along) > from + 1e-6)
        nearest = Math.min(nearest, Math.max(0, Math.min(...along)));
    }
    return nearest;
  }
  blocks(from, to, halfWidth = FEET - 0.02) {
    const length = Math.hypot(to.x - from.x, to.z - from.z),
      a = Math.atan2(to.x - from.x, to.z - from.z);
    return this.reach(from.x, from.z, a, halfWidth) < length;
  }
  // Next point to walk to for a body of `radius`: breadth-first over the cells
  // it fits in. If the goal cannot be reached, heads for the closest it can.
  waypoint(from, to, radius, visible) {
    const { halfX, halfZ, pillars } = this.arena;
    const fits = (i, j) => {
      const x = (i + 0.5) * CELL,
        z = (j + 0.5) * CELL;
      return (
        this.cells.get(key(i, j))?.state !== "hole" &&
        Math.abs(x) <= halfX - Math.min(radius, 0.7) &&
        Math.abs(z) <= halfZ - Math.min(radius, 0.7) &&
        pillars.every((p) => Math.hypot(x - p.x, z - p.z) >= p.r + radius - 0.1)
      );
    };
    const away = (i, j) =>
      Math.hypot((i + 0.5) * CELL - to.x, (j + 0.5) * CELL - to.z);
    const start = [index(from.x), index(from.z)],
      came = new Map([[key(...start), null]]),
      queue = [start];
    let best = start;
    for (let n = 0; n < queue.length; n++) {
      const [i, j] = queue[n];
      if (away(i, j) < away(...best)) best = [i, j];
      for (const [di, dj] of NEXT) {
        const a = i + di,
          b = j + dj,
          k = key(a, b);
        if (came.has(k) || !fits(a, b)) continue;
        came.set(k, key(i, j));
        queue.push([a, b]);
      }
    }
    // Walk the path back to the farthest point reachable in a straight line.
    let step = null;
    for (let k = key(...best); came.get(k) !== null; k = came.get(k)) {
      const [i, j] = k.split(",").map(Number);
      step = { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL };
      if (!this.blocks(from, step) && visible(step)) break;
    }
    return step;
  }
}
// Keeps the part of a polygon with sign * side <= limit.
function clip(points, sign, limit) {
  const out = [];
  points.forEach((p, n) => {
    const q = points[(n + 1) % points.length],
      dp = sign * p[1] - limit,
      dq = sign * q[1] - limit;
    // Touching an edge exactly does not count as overlapping.
    if (dp < -1e-9) out.push(p);
    if ((dp < -1e-9 && dq > 1e-9) || (dp > 1e-9 && dq < -1e-9)) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}
