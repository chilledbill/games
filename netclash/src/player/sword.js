import { angDiff } from "../core/math.js";
import { strikeArea } from "../combat/attack.js";
import { sector } from "../combat/geometry.js";
function nearest(game, max, angle, cone) {
  let best = null,
    score = Infinity;
  const p = game.player.pose;
  for (const e of game.enemies) {
    if (e.brain.mode === "spawn") continue;
    const dx = e.pose.x - p.x,
      dz = e.pose.z - p.z,
      d = Math.hypot(dx, dz) - e.collider.radius;
    const s = d + Math.abs(angDiff(Math.atan2(dx, dz), angle)) * 1.2;
    const inCone = Math.abs(angDiff(Math.atan2(dx, dz), angle)) <= cone + 1e-6;
    if (d <= max && inCone && s < score) {
      score = s;
      best = e;
    }
  }
  return best;
}
export function beginSword(game, mv) {
  const p = game.player,
    { combo, sword } = game.tuning,
    i = p.comboT > 0 ? p.combo % combo.length : 0,
    c = combo[i];
  const want = mv.len > 0.2 ? Math.atan2(mv.x, mv.z) : p.pose.a,
    e = sword.assist
      ? nearest(game, c.range + sword.assistRange, want, sword.assistAngle)
      : null;
  const dx = e ? e.pose.x - p.pose.x : 0,
    dz = e ? e.pose.z - p.pose.z : 0;
  p.pose.a = e ? Math.atan2(dx, dz) : want;
  p.atk = {
    c,
    i,
    t: 0,
    done: false,
    lunge: e && Math.hypot(dx, dz) - e.collider.radius < 1 ? 0 : c.lunge,
  };
  p.combo = i + 1;
  p.buffer = 0;
  game.emit("sound", i === 2 ? 240 : 360 + i * 60, 0.09, "triangle", 0.04);
}
export function updateSword(game, dt) {
  const p = game.player,
    a = p.atk,
    c = a.c;
  a.t += dt;
  if (!a.done && a.t >= c.hitTime) {
    a.done = true;
    const area = sector(c.range, c.arc),
      finisher = a.i === 2;
    game.emit("slash", p.pose, area, finisher ? 0xffd24a : 0x35e6ff, 0.7, 0.45);
    if (
      strikeArea(game, p, game.enemies, area, c, {
        collider: true,
        closeHit: game.tuning.sword.closeHit,
        gain: true,
      })
    ) {
      game.hitstop = finisher ? 0.1 : 0.045;
      game.emit("shake", finisher ? 0.25 : 0.08);
      game.emit("sound", finisher ? 110 : 170, 0.12, "square", 0.07);
    }
  }
  if (a.t >= c.hitTime + c.recovery) {
    p.atk = null;
    p.comboT = a.i === 2 ? 0 : game.tuning.sword.comboWindow;
  }
  return a.t < c.hitTime ? a.lunge : 0;
}
