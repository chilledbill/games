// Pixel-art character sprites for Relay Frontier, drawn in code (original
// placeholder art) and shown as camera-facing billboards in the 3D world.
//
// Player "relay runner": 24 × 32 px frames. Sheet layout (6 columns × 2 rows):
//   row 0 = facing the camera (3/4 front), row 1 = facing away (3/4 back)
//   columns 0-1 idle, 2-5 walk. Mirror the sprite for the other diagonal.
// Training drone: 24 × 24 px, 4 hover frames in one row.

import { THREE as T } from '../tools/asset-viewer/vendor/engine.js';

const PX = {
  outline: '#0a0f1e', coat: '#22306a', coatLight: '#34489a', coatDark: '#172152',
  armor: '#93a8e0', armorDark: '#5d70b0', visor: '#3ff4ff', visorDark: '#1aa9c4',
  scarf: '#ffb53f', scarfDark: '#c27a14', boot: '#121828', glove: '#4b5c9c', light: '#7ffcff',
};

// Draws into a small grid, then adds a 1 px dark outline around the shape.
function canvasSheet(cols, rows, w, h, drawFrame) {
  const canvas = document.createElement('canvas');
  canvas.width = cols * w; canvas.height = rows * h;
  const ctx = canvas.getContext('2d');
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cell = document.createElement('canvas');
    cell.width = w; cell.height = h;
    const g = cell.getContext('2d');
    const px = (x, y, ww, hh, color) => { g.fillStyle = color; g.fillRect(x, y, ww, hh); };
    drawFrame(px, c, r);
    outline(g, w, h);
    ctx.drawImage(cell, c * w, r * h);
  }
  return canvas;
}

function outline(g, w, h) {
  const img = g.getImageData(0, 0, w, h), d = img.data, solid = i => d[i * 4 + 3] > 0;
  const add = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (solid(i)) continue;
    if ((x > 0 && solid(i - 1)) || (x < w - 1 && solid(i + 1)) || (y > 0 && solid(i - w)) || (y < h - 1 && solid(i + w))) add.push(i);
  }
  for (const i of add) { d[i * 4] = 10; d[i * 4 + 1] = 15; d[i * 4 + 2] = 30; d[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
}

export function drawPlayerSheet() {
  return canvasSheet(6, 2, 24, 32, (px, col, row) => {
    const back = row === 1, walk = col >= 2, f = walk ? col - 2 : col;
    const bob = walk ? (f % 2 ? -1 : 0) : (f ? 1 : 0);   // idle breathes, walk bounces
    const swing = walk ? [1, 0, -1, 0][f] : 0;
    const y0 = 2 + bob;
    // Legs and boots (stride alternates).
    const lStep = walk ? [2, 0, -2, 0][f] : 0;
    px(8, y0 + 20, 3, 6 - Math.max(0, -lStep), PX.coatDark);
    px(13, y0 + 20, 3, 6 - Math.max(0, lStep), PX.coatDark);
    px(8 - Math.max(0, lStep) / 2, y0 + 25 - Math.max(0, -lStep), 4, 2, PX.boot);
    px(13 + Math.max(0, -lStep) / 2, y0 + 25 - Math.max(0, lStep), 4, 2, PX.boot);
    // Coat body.
    px(7, y0 + 11, 10, 10, PX.coat);
    px(6, y0 + 17, 12, 4, PX.coat);
    px(7, y0 + 11, 2, 9, PX.coatLight);
    px(7, y0 + 19, 10, 1, PX.coatDark);
    if (!back) {
      px(11, y0 + 12, 4, 4, PX.armor);              // chest plate
      px(11, y0 + 15, 4, 1, PX.armorDark);
      px(12, y0 + 13, 2, 1, PX.light);              // relay light
    } else {
      px(9, y0 + 11, 6, 6, PX.armorDark);            // pack
      px(10, y0 + 12, 4, 4, PX.armor);
      px(11, y0 + 13, 2, 2, PX.visor);
    }
    // Arms (swing opposite to legs).
    px(5, y0 + 12 + swing, 2, 6, PX.coatLight);
    px(17, y0 + 12 - swing, 2, 6, PX.coat);
    px(5, y0 + 18 + swing, 2, 2, PX.glove);
    px(17, y0 + 18 - swing, 2, 2, PX.glove);
    // Scarf with a trailing tail that flutters.
    px(7, y0 + 9, 10, 2, PX.scarf);
    px(7, y0 + 10, 10, 1, PX.scarfDark);
    const tail = walk ? f % 2 : 0;
    if (back) px(10, y0 + 11, 3, 3 + tail, PX.scarf);
    else px(4 - tail, y0 + 10, 3 + tail, 2, PX.scarf);
    // Helmet.
    px(8, y0 + 1, 8, 8, PX.armor);
    px(9, y0, 6, 1, PX.armor);
    px(8, y0 + 1, 2, 7, PX.armorDark);
    px(15, y0 + 3, 2, 3, PX.armorDark);            // side antenna housing
    px(16, y0 - 1 + (f % 2), 1, 3, PX.visor);      // antenna light
    if (!back) {
      px(11, y0 + 4, 5, 2, PX.visor);               // visor faces 3/4 right
      px(11, y0 + 5, 5, 1, PX.visorDark);
    } else {
      px(10, y0 + 3, 4, 1, PX.armorDark);
    }
  });
}

export function drawDroneSheet() {
  const C = { shell: '#3b1630', plate: '#8a2b4f', rim: '#d4577a', eye: '#ff5266', core: '#ffd07a', jet: '#f42dfa', dark: '#22091c' };
  return canvasSheet(4, 1, 24, 24, (px, f) => {
    const y = [0, -1, -1, 0][f];
    px(6, 6 + y, 12, 9, C.shell);
    px(8, 4 + y, 8, 2, C.plate);
    px(5, 8 + y, 1, 5, C.plate); px(18, 8 + y, 1, 5, C.plate);
    px(2, 9 + y, 3, 2, C.rim); px(19, 9 + y, 3, 2, C.rim);     // fins
    px(9, 8 + y, 6, 4, C.dark);
    px(10, 9 + y, 4, 2, C.eye);
    px(11 + (f > 1 ? 1 : 0), 9 + y, 1, 1, C.core);
    px(8, 15 + y, 8, 2, C.plate);
    px(10, 17 + y, 4, 1, C.shell);
    if (f % 2) px(11, 18 + y, 2, 3, C.jet); else px(11, 18 + y, 2, 2, C.jet);
  });
}

// Billboard mesh anchored at its feet. frameAt(col, row) picks a frame.
export function createBillboard(canvas, cols, rows, worldW, worldH) {
  const tex = new T.CanvasTexture(canvas);
  tex.magFilter = T.NearestFilter;
  tex.minFilter = T.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = T.SRGBColorSpace;
  tex.repeat.set(1 / cols, 1 / rows);
  const geo = new T.PlaneGeometry(worldW, worldH);
  geo.translate(0, worldH / 2, 0);
  const mat = new T.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: T.DoubleSide });
  const mesh = new T.Mesh(geo, mat);
  mesh.renderOrder = 3;
  mesh.frameAt = (col, row) => tex.offset.set(col / cols, 1 - (row + 1) / rows);
  mesh.frameAt(0, 0);
  return mesh;
}

// Soft dark ellipse under a character, kept on the floor below it.
export function createContactShadow(radius = 0.36) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d'), grad = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,.75)'); grad.addColorStop(0.6, 'rgba(0,0,0,.45)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(canvas);
  const mesh = new T.Mesh(new T.PlaneGeometry(radius * 2, radius * 1.6),
    new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 2;
  return mesh;
}
