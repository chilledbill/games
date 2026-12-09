/**
 * The two canvases and the small drawing helpers everything else uses.
 *
 * The scene is drawn on a tiny 320x180 canvas (`low`, with context `g`) so the
 * pixel art stays crisp. `present()` in HUD.js then scales it up onto the
 * visible canvas (`view`, with context `viewContext`), where the painted UI is drawn sharp on top.
 */
import { SCENE } from '../config/Balance.js';

export const view = document.getElementById('c');
export const viewContext = view.getContext('2d');

/** The small off-screen scene canvas and its context. */
export const low = document.createElement('canvas');
low.width = SCENE.width;
low.height = SCENE.height;
export const g = low.getContext('2d');
g.imageSmoothingEnabled = false;

/** Fill a rectangle, snapped to whole pixels. */
export function rect(color, x, y, w, h) {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

/** Draw outlined pixel text on the scene canvas. */
export function text(message, x, y, color, align = 'left') {
  g.font = 'bold 8px monospace';
  g.textAlign = align;
  g.fillStyle = '#14121f';
  g.fillText(message, x + 1, y + 1);
  g.fillStyle = color;
  g.fillText(message, x, y);
}

/**
 * Draw a sprite standing at (x, y), flipped to face left or right.
 * @param {number} face 1 = right, -1 = left (mirrors the image)
 * @param {number} rotation radians, rotated in the direction of facing
 */
export function blit(image, x, y, face, rotation = 0) {
  g.save();
  g.translate(Math.round(x), Math.round(y - image.height / 2));
  g.scale(face, 1);
  if (rotation) g.rotate(rotation * face);
  g.drawImage(image, -image.width / 2, -image.height / 2);
  g.restore();
}

/** Soft oval shadow on the ground; shrinks as the thing rises (z). */
export function shadow(x, y, z, big) {
  const width = Math.max(6, (big ? 22 : 14) - z / 8);
  rect('rgba(10,8,20,.45)', x - width / 2, y - 1, Math.round(width), 3);
  rect('rgba(10,8,20,.45)', x - width / 2 + 2, y - 2, Math.round(width - 4), 5);
}
