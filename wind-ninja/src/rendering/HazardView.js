/**
 * Draws stage hazards: scorch marks, spike patches, the trap lever, barrels,
 * arrows, shockwave rings and the archer's bow and aim line.
 */
import { game } from '../core/GameState.js';
import { SCENE } from '../config/Balance.js';
import { rect, shadow } from './Canvas.js';
import { STATE } from '../entities/EnemyTypes.js';
import { SPIKE_PHASE, SPIKE_TYPE_BUTTON } from '../systems/Spikes.js';
import { BARREL_TYPE_TNT } from '../systems/Hazards.js';

const { left: LEFT, right: RIGHT } = SCENE;

export function drawGroundHazards() {
  for (const q of game.scorch) {
    rect('rgba(15,10,18,.45)', q.x - 13, q.y - 3, 26, 7);
    rect('rgba(15,10,18,.45)', q.x - 8, q.y - 5, 16, 11);
  }
  for (const k of game.spikes) {
    const up = k.phase === SPIKE_PHASE.UP,
      warn = k.phase === SPIKE_PHASE.WARN,
      blink = warn && Math.floor(game.t * 14) % 2;
    if (k.type === SPIKE_TYPE_BUTTON)
      for (let x = k.x1 + 2; x < k.bx - 3; x += 5) rect('#2b293c', x, k.by + 8, 3, 1); // wire to the button
    rect('#14121f', k.x0 - 2, k.y0 - 2, k.x1 - k.x0 + 4, k.y1 - k.y0 + 4);
    rect(blink ? '#7a2f3c' : '#3a2c36', k.x0, k.y0, k.x1 - k.x0, k.y1 - k.y0);
    for (let x = k.x0 - 2; x <= k.x1 + 2; x += 4) {
      const c = blink ? '#ff5d3f' : '#e8b33f';
      rect(c, x, k.y0 - 2, 2, 1);
      rect(c, x, k.y1 + 1, 2, 1);
    } // warning edge
    for (let row = 0, y = k.y0 + 6; y <= k.y1; y += 6, row++)
      for (let x = k.x0 + 3 + (row % 2) * 3; x < k.x1 - 2; x += 7) {
        rect('#14121f', x - 2, y - 1, 5, 2);
        if (up) {
          rect('#8d879c', x - 1, y - 3, 3, 2);
          rect('#e8e8f4', x, y - 6, 1, 3);
          rect('#c0405a', x, y - 6, 1, 1);
        } else if (warn) rect('#e8e8f4', x, y - 2, 1, 2);
      }
  }
}
export function drawLever(k) {
  const x = k.bx,
    y = k.by,
    pressed = k.phase !== SPIKE_PHASE.DOWN,
    ready = !pressed && k.timer <= 0;
  shadow(x, y, 0);
  rect('#14121f', x - 5, y - 10, 10, 10);
  rect('#6b6478', x - 4, y - 9, 8, 8);
  rect('#8d879c', x - 4, y - 9, 8, 1);
  rect('#14121f', x - 3, y - (pressed ? 12 : 14), 6, pressed ? 3 : 5);
  rect(ready ? '#ff5d3f' : '#7a2f3c', x - 2, y - (pressed ? 11 : 13), 4, pressed ? 1 : 3);
}
export function drawBarrel(b) {
  shadow(b.x, b.y, b.z);
  const x = Math.round(b.x),
    y = Math.round(b.y - b.z),
    tnt = b.type === BARREL_TYPE_TNT;
  const flash = b.fuse > 0 && Math.floor(game.t * 30) % 2;
  rect('#14121f', x - 5, y - 15, 10, 15);
  rect('#14121f', x - 6, y - 12, 12, 9);
  rect(flash ? '#ffffff' : tnt ? '#c8372f' : '#8a5a3b', x - 4, y - 14, 8, 13);
  rect(flash ? '#ffffff' : tnt ? '#c8372f' : '#8a5a3b', x - 5, y - 11, 10, 7);
  rect(tnt ? '#ef6a4a' : '#a9713f', x - 3, y - 14, 2, 13);
  rect(tnt ? '#3a2430' : '#4a3440', x - 5, y - 12, 10, 1);
  rect(tnt ? '#3a2430' : '#4a3440', x - 5, y - 4, 10, 1);
  if (tnt) {
    // yellow band with a flame mark
    rect('#ffd23f', x - 5, y - 10, 10, 5);
    rect('#14121f', x, y - 10, 1, 1);
    rect('#14121f', x - 1, y - 9, 3, 1);
    rect('#14121f', x - 2, y - 8, 5, 2);
    rect('#ffd27a', x + 1, y - 17, 1, 2);
    if (Math.floor(game.t * 6) % 2) rect('#ffffff', x + 2, y - 18, 1, 1);
  }
}
export function drawBow(e, lean) {
  const x = Math.round(e.x + lean + e.face * 8),
    y = Math.round(e.y - e.z - 11);
  for (let i = -6; i <= 6; i++)
    rect('#a9713f', x + e.face * (3 - Math.round((i * i) / 12)), y + i, 1, 1);
  if (e.state === STATE.WINDUP) {
    rect('#e8e8f4', x - e.face * 3, y, 1, 1);
    rect('#d9c27a', Math.min(x - e.face * 3, x + e.face * 6), y, 9, 1);
    for (let d = 14; d < 260; d += 9) {
      const px = e.x + e.face * d;
      if (px > LEFT && px < RIGHT)
        rect(
          Math.floor(game.t * 12) % 2 ? 'rgba(255,93,63,.8)' : 'rgba(255,93,63,.35)',
          px,
          y,
          4,
          1
        );
    }
  }
}
export function drawAirHazards() {
  for (const a of game.arrows) {
    shadow(a.x, a.y, a.z + 60);
    const d = Math.sign(a.vx) || 1,
      y = a.y - a.z;
    rect('#14121f', a.x - 6, y - 1, 12, 3);
    rect('#d9c27a', a.x - 5, y, 10, 1);
    rect(a.mine ? '#3ee6c1' : '#ff5d6c', a.x + d * 4, y - 1, 2, 3);
    rect('#ffffff', a.x - d * 6, y - 1, 2, 3);
  }
  for (const r of game.rings) {
    // shockwave: the final size is the true blast game.area
    const k = 1 - r.life / 0.45,
      now = r.R * Math.min(1, k * 2.2);
    for (let a = 0; a < 6.28; a += 0.07) {
      rect(
        k < 0.5 ? '#ffffff' : '#ff8c42',
        r.x + Math.cos(a) * now,
        r.y + (Math.sin(a) * now) / 1.8,
        2,
        2
      );
      if (a % 0.28 < 0.07)
        rect('#ffd23f', r.x + Math.cos(a) * r.R, r.y + (Math.sin(a) * r.R) / 1.8, 2, 1);
    }
  }
}
