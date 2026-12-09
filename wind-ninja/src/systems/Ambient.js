/**
 * Scenery that reacts to wind: drifting leaves, hanging lanterns, banners,
 * the garden's incense smoke, loose fence boards and the cherry tree.
 *
 * This is simulation only (positions and springs). Nothing here affects
 * fighting; rendering/Scenery.js draws it. It lives in systems/ because the
 * lab area changes (walking off the edge) are driven from the update loop.
 */
import { game } from '../core/GameState.js';
import { playNoise } from '../core/Audio.js';
import { rand } from '../core/MathUtil.js';
import { SCENE, tuning } from '../config/Balance.js';
import { windAt } from './Wind.js';
import { STATE } from '../entities/EnemyTypes.js';

const { width: W, height: H, left: LEFT, right: RIGHT } = SCENE;

/** Leaves and petals on the street: how many exist, and how many start on the ground. */
const LEAF_COUNT = 120;
const LEAVES_STARTING_ON_GROUND = 85;
const LEAF_COLORS = ['#d9773f', '#b5523b', '#e0a84e', '#8f6a45', '#f2b6c8', '#f7d7df'];
/** A leaf or petal, either lying on the ground or somewhere in the air. */
function newLeaf(onGround) {
  return {
    x: rand(LEFT, RIGHT),
    y: rand(111, H - 3),
    z: onGround ? 0 : rand(20, 150),
    vx: 0,
    vy: 0,
    vz: 0,
    c: LEAF_COLORS[Math.floor(rand(0, LEAF_COLORS.length))],
    phase: rand(0, 6.3),
    light: rand(0.6, 1.3),
    rest: rand(5, 22),
  };
}
/** Scatter a fresh set of leaves and clear the breeze streaks. */
export function resetLeaves() {
  game.leaves = Array.from({ length: LEAF_COUNT }, (_, i) =>
    newLeaf(i < LEAVES_STARTING_ON_GROUND)
  );
  game.breezes = [];
}
/** Leaves ride the wind boxes, get stirred by sliding bodies, then drift and settle. */
export function updateLeaves(dt) {
  const movers = game.foes.filter((f) => f.state === STATE.FLY && f.z < 14 && Math.abs(f.vx) > 50);
  for (let i = 0; i < game.leaves.length; i++) {
    const q = game.leaves[i];
    for (const w of game.winds) {
      const sy = q.y - q.z;
      if (q.x < w.x0 || q.x > w.x1 || sy < w.y0 || sy > w.y1) continue;
      q.vx += w.ax * 0.14 * q.light * dt;
      q.vz +=
        (Math.abs(w.ax) * 0.05 + Math.max(0, -w.ay) * 0.16) * q.light * dt * (q.z < 45 ? 1 : 0);
      q.vy += rand(-120, 120) * dt;
    }
    // bodies skidding past stir things up
    for (const f of movers)
      if (q.z < 4 && Math.abs(q.x - f.x) < 9 && Math.abs(q.y - f.y) < 7) {
        q.vx = f.vx * rand(0.2, 0.5);
        q.vz = rand(25, 60);
      }
    if (q.z > 0 || q.vz > 0) {
      q.vz -= 70 * dt;
      q.z += q.vz * dt;
      q.vz = Math.max(q.vz, -16 - 6 * q.light); // light things float down slowly
      q.vx += (-9 - q.vx) * Math.min(1, dt * 1.6); // ease back to the night breeze
      q.x += (q.vx + Math.sin(game.t * 3 + q.phase) * 10) * dt;
      if (q.z <= 0) {
        q.z = 0;
        q.vz = 0;
      }
    } else {
      q.x += q.vx * dt;
      q.vx *= Math.pow(0.04, dt);
      q.rest -= dt;
    }
    q.y = Math.min(H - 3, Math.max(111, q.y + q.vy * dt));
    q.vy *= Math.pow(0.05, dt);
    if (q.x < LEFT - 3 || q.x > RIGHT + 3) {
      if (q.z > 8 && q.x < LEFT) {
        q.x = RIGHT;
      } else {
        q.x = Math.min(RIGHT, Math.max(LEFT, q.x));
        q.vx *= -0.2;
      }
    }
    if (q.rest <= 0) {
      game.leaves[i] = newLeaf(false);
      game.leaves[i].z = rand(130, 175);
    }
  }
  if (game.breezes.length < 3 && Math.random() < dt * 0.8)
    game.breezes.push({ x: W + 10, y: rand(30, 150), len: rand(14, 34), speed: rand(70, 130) });
  for (const b of game.breezes) b.x -= b.speed * dt;
  game.breezes = game.breezes.filter((b) => b.x + b.len > 0);
}
/** Put the street lanterns and banners back to rest. */
export function resetScenery() {
  game.lanterns = [104, 137, 170, 203, 236].map((x, i) => ({
    x,
    a: 0,
    v: 0,
    lift: 0,
    lv: 0,
    phase: i * 1.7,
  }));
  game.banners = [48, 128, 268].map((x, i) => ({
    x,
    top: 72,
    c: ['#a5384a', '#2f6f7a', '#6a4a99'][i],
    phase: i * 2.1,
    n: Array.from({ length: 10 }, (_, j) => ({ x, y: 72 + j * 2, px: x, py: 72 + j * 2 })),
  }));
}
/** Swing the lanterns and flutter the banners in whatever wind is blowing. */
export function updateScenery(dt) {
  for (const l of game.lanterns) {
    const [ax, ay] = windAt(l.x);
    const idle = Math.sin(game.t * 1.3 + l.phase) * 1.2 * tuning.breeze;
    l.v +=
      (-30 * Math.sin(l.a) -
        l.v * 0.9 * tuning.lanSettle +
        (ax * 0.022 * tuning.lanSwing * Math.cos(l.a)) / tuning.lanWeight +
        idle) *
      dt;
    l.a = Math.max(-1.9, Math.min(1.9, l.a + l.v * dt));
    l.lv +=
      (-l.lift * 90 -
        l.lv * 4 * tuning.lanSettle +
        (ay * 0.12 * tuning.lanSwing) / tuning.lanWeight) *
      dt;
    l.lift += l.lv * dt;
  }
  for (const b of game.banners) {
    const c = b.n;
    for (let i = 1; i < c.length; i++) {
      const q = c[i],
        [ax, ay] = windAt(q.x),
        blow = Math.abs(ax) + Math.abs(ay);
      let fx =
        ax * 0.45 * tuning.banPush +
        Math.sin(game.t * 2.2 - i * 0.55 + b.phase) * 28 * tuning.breeze;
      fx += Math.sin(game.t * 24 - i * 1.4 + b.phase) * blow * 0.22 * tuning.banFlutter;
      const fy = 240 * tuning.banWeight + ay * 0.4 * tuning.banPush;
      const vx = (q.x - q.px) * 0.94,
        vy = (q.y - q.py) * 0.94;
      q.px = q.x;
      q.py = q.y;
      q.x += vx + fx * dt * dt;
      q.y += vy + fy * dt * dt;
    }
    for (let pass = 0; pass < 2; pass++)
      for (let i = 1; i < c.length; i++) {
        const a = c[i - 1],
          q = c[i],
          dx = q.x - a.x,
          dy = q.y - a.y,
          d = Math.hypot(dx, dy) || 1;
        q.x = a.x + (dx / d) * 2;
        q.y = a.y + (dy / d) * 2;
      }
  }
}
/** Where the incense burner and the cherry tree stand in the garden. */
export const TREE = { x: 244, y: 80 },
  BURNER = { x: 70, y: 122 };
/** Fence board geometry. */
export const FENCE_TOP = 90,
  FENCE_H = 21;
/** A fence board at its post. The middle stretch of the fence is loose and can be torn off. */
function newBoard(i) {
  const x = 22 + i * 9;
  return {
    home: x,
    x,
    y: 110,
    z: 0,
    vx: 0,
    vz: 0,
    a: 0,
    va: 0,
    hits: 0,
    off: false,
    away: 0,
    rest: 0,
    loose: i >= 9 && i <= 18,
    wob: 0,
  };
}
/** Reset the temple garden: smoke, fence boards, tree branches and petals. */
export function resetGarden() {
  game.smoke = [];
  game.boards = Array.from({ length: 31 }, (_, i) => newBoard(i));
  game.crown = [
    [-20, -2, 11],
    [-6, -12, 14],
    [12, -8, 13],
    [24, 3, 10],
    [2, 2, 13],
    [-12, 8, 10],
    [14, 10, 10],
  ].map(([dx, dy, r], i) => ({
    dx: Math.round(dx * 0.68),
    dy: Math.round(dy * 0.68),
    r: Math.round(r * 0.68),
    o: 0,
    v: 0,
    phase: i * 1.3,
    seen: false,
  }));
  game.blossom = [];
}
/** Smoke drifts, loose boards tear off under gusts, the cherry tree sways and sheds petals. */
export function updateGarden(dt) {
  // smoke: soft puffs that the wind shoves around and tears apart
  if (Math.random() < dt * 14 * tuning.smokeAmount)
    game.smoke.push({
      x: BURNER.x + rand(-2, 2),
      h: 14,
      vx: rand(-2, 2),
      vh: rand(8, 14),
      age: 0,
      life: rand(2.5, 4) * tuning.smokeLinger,
      phase: rand(0, 6),
    });
  for (const q of game.smoke) {
    const [ax, ay] = windAt(q.x);
    if (ax || ay) {
      q.vx += ax * 0.07 * dt + rand(-160, 160) * dt;
      q.vh += (-ay * 0.05 + rand(-120, 120)) * dt;
      q.age += dt * 1.5;
    }
    q.vx +=
      (Math.sin(game.t * 1.7 + q.phase) * 6 - 4 * tuning.breeze - q.vx) * Math.min(1, dt * 1.2);
    q.vh += (11 * tuning.smokeRise - q.vh) * Math.min(1, dt * 1.5);
    q.x += q.vx * dt;
    q.h += q.vh * dt;
    q.age += dt;
  }
  game.smoke = game.smoke.filter((q) => q.age < q.life && q.x > 0 && q.x < W).slice(-260);

  // each cast counts once against a loose board
  const fresh = game.winds.filter((w) => !game.gustSeen.has(w));
  fresh.forEach((w) => game.gustSeen.add(w));
  if (game.gustSeen.size > 40) game.gustSeen = new Set(game.winds);
  let torn = 0;
  for (const w of fresh) {
    const inReach = game.boards.filter(
      (b) => b.loose && !b.off && b.home > w.x0 - 8 && b.home < w.x1 + 8
    );
    inReach.forEach((b) => {
      b.wob = 0.6;
      b.hits++;
    });
    for (const b of inReach.sort(() => Math.random() - 0.5)) {
      if (torn >= 1 || b.hits < Math.round(tuning.tough)) continue; // one board per blast
      b.off = true;
      torn++;
      b.away = 9;
      b.vx = w.ax * 0.045 + rand(-15, 15);
      b.vz = rand(60, 100);
      b.z = 12;
      b.y = rand(116, 128);
      b.va = rand(7, 13) * Math.sign(w.ax || 1);
      playNoise(0.16, 700, 0.6);
    }
  }
  for (let i = 0; i < game.boards.length; i++) {
    const b = game.boards[i];
    b.wob = Math.max(0, b.wob - dt);
    if (!b.off) continue;
    if (b.z > 0 || b.vz > 0) {
      b.vz -= 260 * dt;
      b.z += b.vz * dt;
      b.x += b.vx * dt;
      b.a += b.va * dt;
      if (b.z <= 0) {
        b.z = 0;
        if (b.vz < -60) {
          b.vz *= -0.35;
          b.vx *= 0.6;
          b.va *= 0.5;
          playNoise(0.07, 500, 0.35);
        } else {
          b.vz = 0;
          b.va = 0;
          b.a = Math.PI / 2 + rand(-0.3, 0.3);
        }
      }
    } else {
      const [ax] = windAt(b.x);
      b.vx += ax * 0.02 * dt;
      b.x += b.vx * dt;
      b.vx *= Math.pow(0.03, dt);
      b.away -= dt;
      b.rest += dt;
      if (b.away <= 0) game.boards[i] = newBoard(i); // someone nails it back up
    }
    if (b.x < LEFT || b.x > RIGHT) {
      b.x = Math.min(RIGHT, Math.max(LEFT, b.x));
      b.vx *= -0.3;
    }
  }

  // cherry tree: clumps bend on springs and shed petals
  for (const c of game.crown) {
    const x = TREE.x + c.dx,
      [ax, ay] = windAt(x);
    c.v +=
      (-60 * c.o -
        3.5 * c.v +
        ax * 0.06 * tuning.sway +
        Math.sin(game.t * 1.1 + c.phase) * 14 * tuning.breeze +
        (ay ? rand(-300, 300) * tuning.sway : 0)) *
      dt;
    c.o = Math.max(-9, Math.min(9, c.o + c.v * dt));
    const rate = (ax || ay ? 70 : 0) + Math.abs(c.v) * 0.4 + tuning.breeze * 0.6;
    if (Math.random() < dt * rate * tuning.petals * 0.5)
      game.blossom.push({
        x: x + rand(-c.r, c.r),
        y: rand(114, 170),
        z: 0,
        h: TREE.y + c.dy + rand(-c.r, c.r),
        vx: ax * 0.05 + rand(-8, 8),
        vy: rand(-4, 6),
        rest: rand(4, 8),
        c: Math.random() < 0.5 ? '#f2b6c8' : '#f7d7df',
      });
  }
  for (const q of game.blossom) {
    // z is height above the spot on the ground where the petal will land
    if (!q.set) {
      q.z = q.y - q.h;
      q.set = true;
    }
    const [ax, ay] = windAt(q.x);
    if (q.z > 0) {
      q.vx += ax * 0.08 * dt;
      q.vy += ay * 0.1 * dt;
      q.vy += (14 - q.vy) * Math.min(1, dt * 2);
      q.vx += (-8 * tuning.breeze - q.vx) * Math.min(1, dt * 1.4);
      q.x += (q.vx + Math.sin(game.t * 4 + q.x * 0.2) * 9) * dt;
      q.z -= q.vy * dt;
    } else {
      q.z = 0;
      q.vx += ax * 0.1 * dt;
      q.x += q.vx * dt;
      q.vx *= Math.pow(0.05, dt);
      q.rest -= dt;
    }
  }
  game.blossom = game.blossom
    .filter((q) => q.rest > 0 && q.x > LEFT - 8 && q.x < RIGHT + 8)
    .slice(-260);
}
