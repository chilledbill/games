/**
 * Pixel-art sprites, built at startup from rows of characters and a palette.
 * Every sprite is a small canvas; nothing is loaded from disk.
 *
 * To add an enemy sprite, build its image, stride and flash canvases and store
 * them in `thugs[<enemy type id>]` (see the brute and monk blocks below).
 */
import { ENEMY_TYPE_BRUTE, ENEMY_TYPE_MONK, ENEMY_TYPE_ARCHER } from '../entities/EnemyTypes.js';

/** Turn rows of characters into a canvas image, one pixel per character, using a palette. */
export function sprite(rows, pal) {
  const c = document.createElement('canvas');
  c.width = Math.max(...rows.map((r) => r.length));
  c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) =>
    [...r].forEach((ch, i) => {
      if (pal[ch]) {
        x.fillStyle = pal[ch];
        x.fillRect(i, j, 1, 1);
      }
    })
  );
  return c;
}
const NP = {
  k: '#14121f',
  n: '#2b3a67',
  N: '#44579a',
  s: '#f2b98c',
  w: '#ffffff',
  t: '#3ee6c1',
  T: '#1f9c8b',
  b: '#8a5a3b',
  m: '#c9d2e8',
};
const nTop = [
  '......kkkkk.....',
  '.....kNNNNnk....',
  '....kNNNNNnnk...',
  '....kNkkkkkkk...',
  '....kNssswskk...',
  '....knssssssk...',
  '....kkkkkkkk....',
  '....tttttttk....',
  '....kNTttTnk....',
  '...kNNNttNNnk...',
  '...kNnNNNNnnk...',
  '...ksnNNNNnsk...',
  '...kskbbbbksk...',
  '....kkbmbbkk....',
];
const legs = {
  stand: [
    '....knnkknnk....',
    '....knnk.knnk...',
    '....knnk.knnk...',
    '....kbbk.kbbk...',
    '....kkkk.kkkkk..',
  ],
  a: [
    '....knnnknnk....',
    '...knnk..knnk...',
    '..knnk....knnk..',
    '..kbbk....kbbk..',
    '..kkk.....kkkk..',
  ],
  b: [
    '.....knnnnk.....',
    '.....knnnnk.....',
    '......knnk......',
    '......kbbk......',
    '......kkkkk.....',
  ],
};
const castTop = nTop
  .slice(0, 9)
  .concat([
    '...kNNNttNNnkkk.',
    '...kNnNNNNNNNssk',
    '...kNnNNNNnnkkkk',
    '...kkkbbbbkk....',
    '....kkbmbbkk....',
  ]);
/** The player sprites: standing, four walk frames, and the casting pose. */
export const ninja = {
  stand: sprite(nTop.concat(legs.stand), NP),
  walk: [legs.a, legs.stand, legs.b, legs.stand].map((l) => sprite(nTop.concat(l), NP)),
  cast: sprite(castTop.concat(legs.a), NP),
};
const thugRows = [
  '.....kkkkkk.....',
  '....khhhhhhk....',
  '...khhhhhhhhk...',
  '...krrrrrrrrk...',
  '...ksswksswsk...',
  '...ksssssssk....',
  '....kskkkssk....',
  '....kkssskk.....',
  '..kkvvvssvvkk...',
  '.kvvvvVssVvvvk..',
  '.kssvvVVVVvvssk.',
  '.kssvvVVVVvvssk.',
  '.kskkbbbbbbkksk.',
  '....kppppppk....',
  '....kpppkpppk...',
  '...kppk..kppk...',
  '...kppk..kppk...',
  '...koook.koook..',
  '...kkkkk.kkkkk..',
];
/**
 * One entry per enemy type id: normal image, mid-stride image, white hit-flash image,
 * headband colour (for the cloth tails), plus skin and sleeve colours used when drawing fists.
 * @type {Array<{img:HTMLCanvasElement, step:HTMLCanvasElement, flash:HTMLCanvasElement, band:string, skin:string, sleeve:string}>}
 */
export const thugs = [
  { v: '#a63d4a', V: '#d65a5f', r: '#f4d35e', h: '#3b2a24' },
  { v: '#4f7a3a', V: '#72a352', r: '#e8e8e8', h: '#1d1d28' },
  { v: '#7a4a8f', V: '#a46cba', r: '#ff8c42', h: '#6b3f22' },
].map((c) => {
  const pal = {
    k: '#14121f',
    s: '#d99a6c',
    w: '#fff',
    b: '#3a2a1c',
    p: '#3d3f55',
    o: '#22202c',
    ...c,
  };
  const white = {};
  for (const key in pal) white[key] = '#ffffff';
  const stride = thugRows
    .slice(0, 14)
    .concat([
      '...kppk..kppk...',
      '..kppk....kppk..',
      '..kppk....kppk..',
      '..koook...koook.',
      '..kkkkk...kkkkk.',
    ]);
  return {
    img: sprite(thugRows, pal),
    step: sprite(stride, pal),
    flash: sprite(thugRows, white),
    band: c.r,
    skin: pal.s,
    sleeve: c.V,
  };
});

// the brute: bigger sprite, kind 3
(function () {
  const rows = [
    '........kkkkkk........',
    '.......kssssssk.......',
    '......kssssssssk......',
    '......krrrrrrrrk......',
    '......kskwsskwsk......',
    '......ksssssssssk.....',
    '......kshhhhhhsk......',
    '...kkkkhhhhhhhhkkkk...',
    '..kvvvvkhhhhhhkvvvvk..',
    '.kvVVVVVkkkkkkVVVVVvk.',
    'kvvVVVVVVVVVVVVVVVVvvk',
    'kssvkVVVVVVVVVVVVkvssk',
    'kssskVVVVVVVVVVVVksssk',
    'kssskvVVVVVVVVVVvksssk',
    'kssk.kvvvvvvvvvvk.kssk',
    'kssk.kbbbbbmmbbbk.kssk',
    '.kk..kppppppppppk..kk.',
    '.....kppppkkppppk.....',
    '....kppppk..kppppk....',
    '....kpppk....kpppk....',
    '....kpppk....kpppk....',
    '...koooook..koooook...',
    '...koooook..koooook...',
    '...kkkkkkk..kkkkkkk...',
  ];
  const pal = {
    k: '#14121f',
    s: '#c4865c',
    w: '#fff',
    r: '#d63c3c',
    h: '#4a2f22',
    v: '#33566e',
    V: '#4d7f99',
    b: '#3a2a1c',
    m: '#d9c27a',
    p: '#38323f',
    o: '#22202c',
  };
  const white = {};
  for (const key in pal) white[key] = '#ffffff';
  const stride = rows
    .slice(0, 18)
    .concat([
      '...kppppk....kppppk...',
      '...kpppk......kpppk...',
      '...kpppk......kpppk...',
      '..koooook....koooook..',
      '..koooook....koooook..',
      '..kkkkkkk....kkkkkkk..',
    ]);
  thugs[ENEMY_TYPE_BRUTE] = {
    img: sprite(rows, pal),
    step: sprite(stride, pal),
    flash: sprite(rows, white),
    band: pal.r,
    skin: pal.s,
    sleeve: pal.V,
  };
})();
// the staff monk: kind 4
(function () {
  const rows = [
    '.......kk.......',
    '......kyyk......',
    '....kkyyyykk....',
    '..kkyyyyyyyykk..',
    'kkyyyyyyyyyyyykk',
    '.kkkkkkkkkkkkkk.',
    '....kswsswsk....',
    '....kssssssk....',
    '..kkooossoookk..',
    '.koooooooooooOk.',
    '.kssoooOOoooossk',
    '.kssoooOOoooossk',
    '.kskrrrrrrrrksk.',
    '....koooooook...',
    '...koooookoook..',
    '...kooook.kooook',
    '...kook....kook.',
    '...kbbbk...kbbbk',
    '...kkkkk...kkkkk',
  ];
  const pal = {
    k: '#14121f',
    y: '#d8b25a',
    s: '#b9835c',
    w: '#ff4040',
    o: '#d9702b',
    O: '#f09a45',
    r: '#5b2430',
    b: '#2d2530',
  };
  const white = {};
  for (const key in pal) white[key] = '#ffffff';
  const stride = rows
    .slice(0, 14)
    .concat([
      '...koooookoook..',
      '..kooook...koook',
      '..kook......kook',
      '..kbbbk.....kbbk',
      '..kkkkk.....kkkk',
    ]);
  thugs[ENEMY_TYPE_MONK] = {
    img: sprite(rows, pal),
    step: sprite(stride, pal),
    flash: sprite(rows, white),
    band: '#5b2430',
    skin: pal.s,
    sleeve: pal.O,
  };
})();
// the archer: kind 5, a hooded thug
(function () {
  const pal = {
    k: '#14121f',
    s: '#d99a6c',
    w: '#fff',
    b: '#3a2a1c',
    p: '#4a3d33',
    o: '#22202c',
    v: '#2f5d50',
    V: '#46806b',
    r: '#2f5d50',
    h: '#2f5d50',
  };
  const white = {};
  for (const key in pal) white[key] = '#ffffff';
  const stride = thugRows
    .slice(0, 14)
    .concat([
      '...kppk..kppk...',
      '..kppk....kppk..',
      '..kppk....kppk..',
      '..koook...koook.',
      '..kkkkk...kkkkk.',
    ]);
  thugs[ENEMY_TYPE_ARCHER] = {
    img: sprite(thugRows, pal),
    step: sprite(stride, pal),
    flash: sprite(thugRows, white),
    band: '#c9b36a',
    skin: pal.s,
    sleeve: pal.V,
  };
})();
