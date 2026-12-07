// Arena layouts for the Relay Frontier environment sandbox.
//
// Pure data: no rendering, no Three.js. Each layout is a grid of 2 m cells
// (row 0 is north / -Z, column 0 is west / -X). layout.js turns these into
// model placements, parapets and colliders.
//
// Cell legend
//   .  standard data floor (01-01)        ~  void (no floor, fall-off)
//   r  reinforced floor (01-02)           h  hard-light floor (01-03)
//   c  circuit floor (01-04)              f  floating deck over void (01-12)
//   =  half-width catwalk along X (01-08) |  half-width catwalk along Z (01-08)
//   B  raised block, deck at +1.5 m (01-09)
//   D  double block, deck at +3 m (01-10), full line-of-sight blocker
//   S  floor with a floating step deck at +0.75 m (01-01 + 01-12)
//
// Parapets (01-05 straight, 01-06 corner) are generated automatically on
// every side of a cell that faces void or the outside, so the outline of the
// map is the playable boundary. Catwalks (= and |) are left open on purpose.
//
// props: extra geometry placed on a cell at that cell's surface height.
//   {wall:'edge'|'broken', cell:[col,row], at:'N'|'S'|'E'|'W'|'X'|'Z'}
//     N/S/E/W sit on that side of the cell; X/Z run through the cell centre
//     along that axis.
//   {corner:'outer'|'inner', cell:[col,row], turn:0-3}
//     turn 0 wraps the E+S sides; each turn rotates the piece a quarter turn
//     counter-clockwise on the map (1 = N+E, 2 = W+N, 3 = S+W).
//
// spawns: suggested positions only, in cells (fractions allowed).
// interactables: optional [{cell:[col,row], label}] spots that show a prompt.

export const arenas = [
  {
    id: 'combat',
    name: 'Combat Room',
    summary: 'Test room for combat: open centre ring, two perches, two pillars, low cover and a relay node.',
    map: [
      '~........~',
      '..........',
      '.D......B.',
      '........S.',
      '...cccc...',
      '...chhc...',
      '...cccc...',
      '.S........',
      '.B......D.',
      '~........~',
    ],
    props: [
      { wall: 'edge', cell: [2, 3], at: 'X' },
      { wall: 'broken', cell: [7, 6], at: 'X' },
      { wall: 'edge', cell: [6, 1], at: 'Z' },
      { wall: 'edge', cell: [3, 8], at: 'Z' },
    ],
    interactables: [{ cell: [4.5, 5], label: 'Access relay node' }],
    spawns: {
      player: [4.5, 8],
      enemies: [[3, 1.5], [6.5, 2.5], [4.5, 0.5]],
    },
  },
  {
    id: 'open',
    name: 'Open Arena',
    summary: 'Basic movement test. Wide floor, two corner perches with steps, two low walls.',
    map: [
      '~......~',
      '.BS....r',
      '.S......',
      '...cc...',
      '...cc...',
      '......S.',
      'r....SB.',
      '~......~',
    ],
    props: [
      { wall: 'edge', cell: [5, 3], at: 'Z' },
      { wall: 'edge', cell: [2, 4], at: 'Z' },
    ],
    spawns: {
      player: [0, 6],
      enemies: [[7, 1], [4, 0.5], [6.5, 3.5]],
    },
  },
  {
    id: 'cover',
    name: 'Cover Arena',
    summary: 'Pillars, perches and low walls that break line of sight and form tighter lanes.',
    map: [
      '~.......~',
      '..D...B..',
      '......S..',
      '.B..c....',
      '.S.cDc.S.',
      '....c..B.',
      '..S......',
      '..B...D..',
      '~.......~',
    ],
    props: [
      { wall: 'edge', cell: [4, 2], at: 'X' },
      { wall: 'edge', cell: [4, 6], at: 'X' },
      { wall: 'broken', cell: [2, 4], at: 'Z' },
      { wall: 'broken', cell: [6, 4], at: 'Z' },
      { corner: 'outer', cell: [1, 6], turn: 2 },
      { corner: 'outer', cell: [7, 2], turn: 0 },
      { wall: 'edge', cell: [6, 1], at: 'W' },
      { wall: 'edge', cell: [2, 7], at: 'E' },
      { wall: 'edge', cell: [1, 3], at: 'E' },
      { wall: 'edge', cell: [7, 5], at: 'W' },
    ],
    spawns: {
      player: [4, 7.5],
      enemies: [[4, 0.5], [1, 1], [7.5, 3]],
    },
  },
  {
    id: 'split',
    name: 'Split Arena',
    summary: 'Two platforms and a central island joined by narrow floating, catwalk and lower routes.',
    map: [
      'r...~~~~~...r',
      '.BS.~...~.SB.',
      '....f.h.f....',
      '....~.D.~....',
      '....=.h.=....',
      '....~~~~~....',
      'r...........r',
    ],
    props: [
      { wall: 'broken', cell: [2, 3], at: 'X' },
      { wall: 'broken', cell: [10, 3], at: 'X' },
      { wall: 'edge', cell: [2, 5], at: 'E' },
      { wall: 'edge', cell: [10, 5], at: 'W' },
      { corner: 'outer', cell: [1, 1], turn: 3 },
      { corner: 'outer', cell: [11, 1], turn: 0 },
    ],
    spawns: {
      player: [1, 4.5],
      enemies: [[11, 4.5], [10, 2.5], [6, 1]],
    },
  },
];
