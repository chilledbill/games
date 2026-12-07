// Compiles an arena definition (arenas.js) into model placements.
//
// Pure JavaScript, no Three.js and no DOM, so the same code runs in the
// browser sandbox, in Node-based checks and later in gameplay code.

export const CELL = 2;            // metres per grid cell
export const FLOAT_STEP_Y = 0.75; // top of the floating step deck on 'S' cells

// Terrain kit ids (asset_manifest.json).
export const PIECE = {
  dataFloor: '01-01', reinforcedFloor: '01-02', hardlightFloor: '01-03', circuitFloor: '01-04',
  edge: '01-05', innerCorner: '01-06', outerCorner: '01-07', halfFloor: '01-08',
  raisedBlock: '01-09', doubleBlock: '01-10', brokenEdge: '01-11', floatingDeck: '01-12',
};

// surface: walk height of the cell. edged: gets parapets toward void.
export const CELL_TYPES = {
  '.': { piece: PIECE.dataFloor, surface: 0, edged: true },
  'r': { piece: PIECE.reinforcedFloor, surface: 0, edged: true },
  'h': { piece: PIECE.hardlightFloor, surface: 0, edged: true },
  'c': { piece: PIECE.circuitFloor, surface: 0, edged: true },
  'f': { piece: PIECE.floatingDeck, surface: 0, edged: true },
  '=': { piece: PIECE.halfFloor, surface: 0, edged: false, catwalk: true, turn: 0 },
  '|': { piece: PIECE.halfFloor, surface: 0, edged: false, catwalk: true, turn: 1 },
  'B': { piece: PIECE.raisedBlock, surface: 1.5, edged: true, block: true },
  'D': { piece: PIECE.doubleBlock, surface: 3, edged: true, block: true },
  'S': { piece: PIECE.dataFloor, surface: 0, edged: true, step: FLOAT_STEP_Y },
  '~': null,
};

export const SIDES = {
  N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0],
};

// One quarter turn (rotation.y += 90°) moves each side like this.
const TURN_SIDE = { E: 'N', N: 'W', W: 'S', S: 'E' };

// Sides an L piece wraps at turn 0 (see model-generator/README.md).
const CORNER_BASE = { [PIECE.innerCorner]: ['W', 'N'], [PIECE.outerCorner]: ['E', 'S'] };

export function rotateSide(side, turn) {
  for (let i = 0; i < ((turn % 4) + 4) % 4; i++) side = TURN_SIDE[side];
  return side;
}

export function cornerSides(piece, turn) {
  return CORNER_BASE[piece].map(s => rotateSide(s, turn));
}

function cornerTurn(piece, a, b) {
  for (let t = 0; t < 4; t++) {
    const s = cornerSides(piece, t);
    if (s.includes(a) && s.includes(b)) return t;
  }
  throw Error(`No corner turn for ${a}/${b}`);
}

// Rotate a local XZ offset by quarter turns (matches Three.js rotation.y).
export function rotateXZ(x, z, turn) {
  switch (((turn % 4) + 4) % 4) {
    case 1: return [z, -x];
    case 2: return [-x, -z];
    case 3: return [-z, x];
    default: return [x, z];
  }
}

export function compileArena(def) {
  const rows = def.map.length, cols = def.map[0].length;
  def.map.forEach((row, r) => {
    if (row.length !== cols) throw Error(`${def.id}: row ${r} has ${row.length} cells, expected ${cols}`);
  });
  const centreX = c => (c - (cols - 1) / 2) * CELL;
  const centreZ = r => (r - (rows - 1) / 2) * CELL;
  const typeAt = (c, r) => {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return null;
    const ch = def.map[r][c];
    if (!(ch in CELL_TYPES)) throw Error(`${def.id}: unknown cell '${ch}' at ${c},${r}`);
    return CELL_TYPES[ch];
  };

  const placements = [], cells = [], warnings = [];
  const place = (piece, x, y, z, turn = 0, extra = {}) =>
    placements.push({ piece, x, y, z, turn: ((turn % 4) + 4) % 4, ...extra });

  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const type = typeAt(c, r);
    if (!type) continue;
    const x = centreX(c), z = centreZ(r);
    cells.push({ c, r, x, z, char: def.map[r][c], surface: type.surface, block: !!type.block, catwalk: !!type.catwalk });
    place(type.piece, x, 0, z, type.turn || 0, { role: 'cell', cell: [c, r] });
    if (type.step) place(PIECE.floatingDeck, x, type.step, z, 0, { role: 'step', cell: [c, r] });
    if (!type.edged) continue;

    // Parapets: every side facing void or the outside, except toward catwalks.
    const open = Object.keys(SIDES).filter(side => {
      const [dc, dr] = SIDES[side], n = typeAt(c + dc, r + dr);
      return !n;
    });
    if (!open.length) continue;
    if (type.step) warnings.push(`${def.id}: step cell ${c},${r} touches the boundary; the parapet will clip the step deck`);
    const y = type.surface;
    let rest = open;
    const pair = [['N', 'E'], ['E', 'S'], ['S', 'W'], ['W', 'N']].find(([a, b]) => open.includes(a) && open.includes(b));
    if (pair) {
      place(PIECE.innerCorner, x, y, z, cornerTurn(PIECE.innerCorner, ...pair), { role: 'boundary', dropOptional: true, cell: [c, r] });
      rest = open.filter(s => !pair.includes(s));
      if (rest.length) warnings.push(`${def.id}: cell ${c},${r} is a dead end (${open.join('')}); corner and straight parapet overlap`);
    }
    for (const side of rest) placeWall(PIECE.edge, x, y, z, side, 'boundary', [c, r]);
  }

  function placeWall(piece, x, y, z, at, role, cell) {
    const off = CELL / 2 - 0.125; // walls follow the outer 0.25 m of the cell
    if (at === 'X') return place(piece, x, y, z, 0, { role, cell });
    if (at === 'Z') return place(piece, x, y, z, 1, { role, cell });
    const [dx, dz] = SIDES[at];
    place(piece, x + dx * off, y, z + dz * off, dx ? 1 : 0, { role, cell });
  }

  for (const prop of def.props || []) {
    const [c, r] = prop.cell, type = typeAt(c, r);
    if (!type) throw Error(`${def.id}: prop on void cell ${c},${r}`);
    const x = centreX(c), z = centreZ(r), y = type.surface;
    if (prop.wall) {
      const piece = prop.wall === 'broken' ? PIECE.brokenEdge : PIECE.edge;
      placeWall(piece, x, y, z, prop.at, 'prop', [c, r]);
    } else if (prop.corner) {
      const piece = prop.corner === 'inner' ? PIECE.innerCorner : PIECE.outerCorner;
      place(piece, x, y, z, prop.turn || 0, { role: 'prop', dropOptional: piece === PIECE.innerCorner, cell: [c, r] });
    }
  }

  const toWorld = ([c, r]) => ({ x: centreX(c), z: centreZ(r) });
  const half = { x: cols * CELL / 2, z: rows * CELL / 2 };
  return {
    id: def.id, name: def.name, summary: def.summary, cols, rows, cellSize: CELL,
    cells, placements, warnings,
    bounds: { minX: -half.x, maxX: half.x, minZ: -half.z, maxZ: half.z },
    interactables: (def.interactables || []).map(i => ({ ...toWorld(i.cell), label: i.label })),
    spawns: {
      player: { ...toWorld(def.spawns.player), label: 'Player' },
      enemies: def.spawns.enemies.map((s, i) => ({ ...toWorld(s), label: 'E' + (i + 1) })),
    },
  };
}
