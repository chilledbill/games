/**
 * Draws the two stage backdrops and everything that moves with the wind in
 * them. Reads the simulation state from systems/Ambient.js; changes nothing.
 */
import { game } from '../core/GameState.js';
import { SCENE, tuning } from '../config/Balance.js';
import { g, rect } from './Canvas.js';
import { TREE, BURNER, FENCE_TOP, FENCE_H } from '../systems/Ambient.js';

const { width: W, height: H } = SCENE;

/** Street backdrop, drawn once. */
export const bg = document.createElement('canvas');
bg.width = W;
bg.height = H;
(function () {
  const x = bg.getContext('2d');
  const r = (c, a, b, w, h) => {
    x.fillStyle = c;
    x.fillRect(a, b, w, h);
  };
  ['#14122b', '#1b1838', '#252047', '#352a57', '#4b3563', '#6a416a'].forEach((c, i) =>
    r(c, 0, i * 14, W, i < 5 ? 14 : 30)
  );
  let seed = 7;
  const n = (m) => (seed = (seed * 137 + 29) % 1009) % m;
  for (let i = 0; i < 50; i++) r(i % 7 ? '#8f8fc4' : '#fff', n(W), n(55), 1, 1);
  for (let y = -14; y <= 14; y++) {
    const w = Math.round(Math.sqrt(196 - y * y));
    r('#f6e7c1', 246 - w, 28 + y, w * 2, 1);
  }
  r('#e2cf9f', 240, 22, 4, 3);
  r('#e2cf9f', 249, 33, 5, 3);
  r('#e2cf9f', 251, 20, 2, 2);
  // pagoda
  for (let i = 0; i < 3; i++) {
    const y = 36 + i * 17,
      w = 28 + i * 10;
    r('#221a3a', 70 - w / 2 + 6, y, w - 12, 17);
    r('#2c2147', 70 - w / 2, y, w, 5);
    r('#2c2147', 70 - w / 2 - 3, y + 3, 4, 2);
    r('#2c2147', 70 + w / 2 - 1, y + 3, 4, 2);
    r('#f2a65a', 66, y + 8, 3, 4);
    r('#f2a65a', 72, y + 8, 3, 4);
  }
  r('#2c2147', 69, 28, 2, 8);
  // house row
  for (let i = 0; i < 8; i++) {
    const a = i * 42 - 6,
      h = 24 + n(14),
      y = 100 - h;
    r('#3a2c3f', a + 3, y, 36, h);
    r('#5a3346', a, y - 4, 42, 5);
    r('#7b4254', a, y - 4, 42, 1);
    for (let k = 0; k < 2; k++) {
      const lit = n(3) > 0;
      r(lit ? '#e9a45b' : '#241d33', a + 8 + k * 17, y + 7, 9, 10);
      r('#3a2c3f', a + 12 + k * 17, y + 7, 1, 10);
      r('#3a2c3f', a + 8 + k * 17, y + 11, 9, 1);
    }
  }
  // fence
  r('#2a1f2b', 0, 92, W, 18);
  for (let i = 0; i < W; i += 9) {
    r('#4a3440', i, 90, 6, 20);
    r('#5f4450', i, 90, 1, 20);
  }
  r('#6d4c52', 0, 96, W, 3);
  // stone street
  r('#4d4a63', 0, 108, W, H - 108);
  r('#2b293c', 0, 108, W, 3);
  for (let row = 0, y = 112; y < H; row++) {
    const h = 6 + row;
    for (let a = -(row % 2) * 13; a < W; a += 26) {
      r('#5a5772', a + 1, y + 1, 24, 1);
      r('#3b3950', a, y, 1, h);
    }
    r('#3b3950', 0, y + h - 1, W, 1);
    y += h;
  }
  for (let i = 0; i < 90; i++) r('#68647f', n(W), 112 + n(66), 2, 1);
  // side walls
  [
    [0, false],
    [W - 14, true],
  ].forEach(([a, flip]) => {
    r('#6b6478', a, 70, 14, H - 70);
    for (let y = 72, k = 0; y < H; y += 9, k++) {
      r('#403a50', a, y, 14, 1);
      r('#403a50', a + (k % 2 ? 4 : 9), y, 1, 9);
    }
    r('#8d879c', flip ? a : a + 12, 70, 2, H - 70);
    r('#a29cb0', a, 67, 14, 4);
    // lantern
    const lx = flip ? a - 3 : a + 11;
    r('#14121f', lx + 2, 76, 2, 5);
    r('#e8543f', lx, 81, 7, 10);
    r('#ffd27a', lx + 2, 83, 3, 6);
    r('#14121f', lx, 80, 7, 2);
    r('#14121f', lx, 90, 7, 2);
  });
})();

/** Temple garden backdrop, drawn once. */
export const bg2 = document.createElement('canvas');
bg2.width = W;
bg2.height = H;
(function () {
  const x = bg2.getContext('2d');
  const r = (c, a, b, w, h) => {
    x.fillStyle = c;
    x.fillRect(a, b, w, h);
  };
  x.drawImage(bg, 0, 0, W, 28, 0, 0, W, 28);
  r('#252047', 0, 28, W, 14);
  r('#352a57', 0, 42, W, 14);
  x.drawImage(bg, 231, 13, 31, 31, 231, 13, 31, 31); // same moon
  ['#352a57', '#4b3563', '#6a416a'].forEach((c, i) => r(c, 0, 56 + i * 14, W, i < 2 ? 14 : 30));
  // hills and a temple roof
  for (let i = 0; i < W; i += 2) {
    const h = 18 + Math.round(10 * Math.sin(i * 0.025) + 6 * Math.sin(i * 0.071));
    r('#2a2347', i, 96 - h, 2, h);
  }
  r('#221a3a', 150, 62, 54, 34);
  r('#2c2147', 140, 58, 74, 6);
  r('#2c2147', 136, 55, 8, 4);
  r('#2c2147', 210, 55, 8, 4);
  r('#2c2147', 154, 50, 46, 8);
  for (const a of [162, 182]) {
    r('#e9a45b', a, 72, 9, 12);
    r('#221a3a', a + 4, 72, 1, 12);
  }
  // grass and a gravel path
  r('#2f4a3c', 0, 108, W, H - 108);
  r('#223529', 0, 108, W, 3);
  let seed = 11;
  const n = (m) => (seed = (seed * 137 + 29) % 1009) % m;
  for (let i = 0; i < 220; i++) r(i % 3 ? '#3d6049' : '#25392d', n(W), 112 + n(66), 1, 2);
  r('#5b576a', 0, 132, W, 30);
  for (let i = 0; i < 230; i++) r(i % 2 ? '#716c82' : '#47445a', n(W), 133 + n(28), 2, 1);
  // stone side walls and lanterns, borrowed from the street
  for (const [a, lx] of [
    [0, 11],
    [W - 14, W - 17],
  ]) {
    x.drawImage(bg, a, 67, 14, H - 67, a, 67, 14, H - 67);
    x.drawImage(bg, lx, 76, 7, 16, lx, 76, 7, 16);
  }
})();

export const treeImg = new Image();
treeImg.src = 'assets/scenery/cherry-tree.png';
export const ropeY = (x) => 56 + Math.sin(((x - 84) / 172) * Math.PI) * 7;
/** One leaf or petal. Flat ones on the ground are drawn small; airborne ones flip as they turn. */
export function drawLeaf(q) {
  const flat = q.z <= 0,
    turn = Math.sin(flat ? q.phase * 7 : game.t * 9 + q.phase) > 0;
  rect(q.c, q.x, q.y - q.z, turn ? 2 : 1, turn ? 1 : flat ? 1 : 2);
}
/** Faint wind streaks that drift across the street. */
export function drawBreezes() {
  for (const b of game.breezes)
    for (let i = 0; i < b.len; i += 2)
      rect('rgba(210,235,255,.16)', b.x + i, b.y + Math.sin((b.x + i) * 0.07) * 2, 2, 1);
}
/** The street's rope, lanterns and banners, drawn behind the fighters. */
export function drawBackScenery() {
  for (let x = 84; x <= 256; x += 2) rect('#14121f', x, ropeY(x), 2, 1);
  for (const l of game.lanterns) {
    const top = ropeY(l.x) + l.lift,
      x = l.x + Math.sin(l.a) * 10,
      y = top + Math.cos(l.a) * 10;
    for (let k = 0; k < 1; k += 0.12)
      rect('#14121f', l.x + (x - l.x) * k, top + (y - top) * k, 1, 1);
    const glow =
      0.1 + Math.min(0.12, Math.abs(l.v) * 0.02) + (Math.abs(l.v) > 2 ? Math.random() * 0.08 : 0);
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.rotate(-l.a);
    rect(`rgba(255,190,90,${glow})`, -8, -2, 16, 15);
    rect('#14121f', -4, 0, 8, 11);
    rect('#e8543f', -4, 1, 8, 9);
    rect('#ffd27a', -2, 2, 4, 7);
    rect('#14121f', -3, 0, 6, 2);
    rect('#14121f', -3, 10, 6, 1);
    rect('#d9a441', 0, 11, 1, 3);
    g.restore();
  }
  for (const b of game.banners) {
    rect('#14121f', b.x - 5, b.top - 3, 10, 3);
    rect('#8a5a3b', b.x - 4, b.top - 2, 8, 1);
    const c = b.n;
    for (let i = 1; i < c.length; i++)
      for (let k = 0; k < 1; k += 0.2) {
        const x = c[i - 1].x + (c[i].x - c[i - 1].x) * k,
          y = c[i - 1].y + (c[i].y - c[i - 1].y) * k;
        rect('#14121f', x - 4, y, 8, 1);
        rect(i === 3 || i === 7 ? '#f6e7c1' : b.c, x - 3, y, 6, 1);
        if (i === 5) rect('#f6e7c1', x - 1, y, 2, 1);
      }
  }
}
/** One fence board, centred on the origin (the caller moves and rotates the canvas). */
export function drawBoard(b) {
  const hurt = b.loose && b.hits > 0;
  rect('#5a3f33', -3, -FENCE_H / 2, 7, FENCE_H);
  rect('#7a5844', -3, -FENCE_H / 2, 1, FENCE_H);
  rect('#3b2a24', 3, -FENCE_H / 2, 1, FENCE_H);
  if (b.loose) {
    rect('#c9b99a', 0, -FENCE_H / 2 + 3, 1, 1);
    if (hurt) rect('#2a1c18', -1, 0, 1, 5);
  }
}
/** The garden's fence, cherry tree, incense burner and fallen boards and petals. */
export function drawGarden() {
  // fence: rail first, then the game.boards still attached
  rect('#3b2a24', 18, 96, W - 36, 2);
  rect('#3b2a24', 18, 106, W - 36, 2);
  for (const b of game.boards) {
    if (b.off) continue;
    const tilt =
      (b.loose ? Math.sin(game.t * 38 + b.home) * b.wob * 0.35 * tuning.rattle : 0) +
      (b.loose && b.hits ? 0.04 * b.hits : 0);
    g.save();
    g.translate(b.home, FENCE_TOP);
    g.rotate(tilt);
    g.translate(0, FENCE_H / 2);
    drawBoard(b);
    g.restore();
  }
  // cherry tree: drawn a row at a time so the canopy can lean while the roots stay put
  if (treeImg.complete && treeImg.width) {
    const w = treeImg.width,
      h = treeImg.height,
      left = Math.round(TREE.x - w / 2),
      top = 115 - h,
      hinge = h * 0.72;
    const lean = game.crown.reduce((sum, c) => sum + c.o, 0) / game.crown.length;
    rect('rgba(10,8,20,.35)', TREE.x - 12, 113, 24, 3);
    for (let y = 0; y < h; y++)
      g.drawImage(
        treeImg,
        0,
        y,
        w,
        1,
        left + Math.round(lean * Math.max(0, (hinge - y) / hinge)),
        top + y,
        w,
        1
      );
  }
  // incense burner
  const bx = BURNER.x,
    by = BURNER.y;
  rect('rgba(10,8,20,.4)', bx - 10, by - 2, 20, 4);
  rect('#14121f', bx - 9, by - 12, 18, 9);
  rect('#8a7a5a', bx - 8, by - 11, 16, 7);
  rect('#b8a678', bx - 8, by - 11, 16, 2);
  rect('#14121f', bx - 11, by - 14, 22, 3);
  rect('#b8a678', bx - 10, by - 13, 20, 1);
  for (const d of [-6, 5]) {
    rect('#14121f', bx + d, by - 3, 3, 3);
  }
  rect('#ff9a4d', bx - 2, by - 15, 1, 2);
  rect('#ff9a4d', bx + 2, by - 15, 1, 2);
  // petals and torn game.boards lying on the ground
  for (const q of game.blossom) if (q.z <= 0) rect(q.c, q.x, q.y, 2, 1);
  for (const b of game.boards) {
    if (!b.off) continue;
    const alpha = Math.min(1, 1 - (b.rest - 1) / 0.5);
    if (alpha <= 0) continue;
    g.globalAlpha = alpha;
    rect('rgba(10,8,20,.35)', b.x - 8, b.y - 1, 16, 3);
    g.save();
    g.translate(Math.round(b.x), Math.round(b.y - b.z - 3));
    g.rotate(b.a);
    drawBoard(b);
    g.restore();
    g.globalAlpha = 1;
  }
}
/** Smoke and falling petals, drawn after the fighters so they drift in front. */
export function drawGardenAir() {
  for (const q of game.smoke) {
    const k = q.age / q.life,
      size = Math.round(2 + k * 7);
    rect(
      `rgba(205,208,230,${(0.34 * (1 - k) * Math.min(1, q.age * 3)).toFixed(3)})`,
      q.x - size / 2,
      BURNER.y - q.h - size / 2,
      size,
      size
    );
  }
  for (const q of game.blossom)
    if (q.z > 0)
      rect(
        q.c,
        q.x,
        q.y - q.z,
        Math.sin(game.t * 9 + q.x) > 0 ? 2 : 1,
        Math.sin(game.t * 9 + q.x) > 0 ? 1 : 2
      );
}
