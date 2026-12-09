/**
 * Draws wind effects: the player's casting streaks, particles, and cloth.
 */
import { game } from '../core/GameState.js';
import { BALANCE } from '../config/Balance.js';
import { rect } from './Canvas.js';
import { thugs } from './Sprites.js';

export function drawCloth(c, colors) {
  if (!c) return;
  for (let i = c.length - 1; i > 0; i--) {
    const a = c[i - 1],
      q = c[i],
      col = colors[i % colors.length];
    rect(col, q.x - 1, q.y - 1, 2, 2);
    rect(col, (a.x + q.x) / 2 - 1, (a.y + q.y) / 2 - 1, 2, 2);
  }
}
export function drawTails(e) {
  const c = thugs[e.kind].band;
  drawCloth(e.tailB, [c]);
  drawCloth(e.tailA, [c]);
}

/** Short speed-line particles: dust, sparks, wind streaks. */
export function drawParticles() {
  for (const q of game.parts) {
    rect(q.c, q.vx < 0 ? q.x : q.x - q.len, q.y, Math.round(q.len), 1);
  }
}

/** Arcs closing in toward the ninja while Pull is active. */
export function drawPullEffect(p) {
  if (p.pulling <= 0) return;
  const progress = 1 - p.pulling / BALANCE.pull.effectTime;
  for (let i = 0; i < 3; i++) {
    const d = Math.max(14, BALANCE.pull.range * (1 - progress) - i * 18);
    for (let a = -1; a <= 1; a += 0.12) {
      rect(
        i ? '#7fe9d4' : '#ffffff',
        p.x + p.face * (d + a * a * 9),
        p.y - 11 + a * (8 + d * 0.12),
        2,
        1
      );
    }
  }
}

/** Rising rings above the updraft column. */
export function drawUpdraftEffect(p) {
  if (p.up <= 0) return;
  const progress = 1 - p.up / BALANCE.updraft.effectTime;
  for (let i = 0; i < 4; i++) {
    const height = (progress * 50 + i * 11) % 48;
    const radius = 15 - height * 0.12;
    for (let a = 0; a < 6.28; a += 0.35) {
      rect(
        Math.sin(a) > 0 ? '#ffffff' : '#3ee6c1',
        p.upX + Math.cos(a + progress * 9) * radius,
        p.upY - height + Math.sin(a + progress * 9) * 3,
        2,
        1
      );
    }
  }
}

/** Arcs flying outward from the ninja while a Gust is being cast. */
export function drawGustEffect(p) {
  if (!(p.cast > 0 && !p.lift && !p.pullCast)) return;
  const progress = 1 - p.cast / BALANCE.gust.castTime;
  for (let i = 0; i < 3; i++) {
    const d = 14 + progress * 55 + i * 13;
    for (let a = -1; a <= 1; a += 0.12) {
      rect(
        i ? '#7fe9d4' : '#ffffff',
        p.x + p.face * (d - a * a * 9),
        p.y - 11 + a * (8 + d * 0.12),
        2,
        1
      );
    }
  }
}
