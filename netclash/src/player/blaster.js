import { angDiff } from "../core/math.js";
import { shotPath } from "../combat/geometry.js";
import { Projectile } from "../combat/Projectile.js";

// Assist only bends toward an enemy already inside a narrow cone ahead.
export function aimAngle(game, facing) {
  const { blaster } = game.tuning,
    p = game.player.pose;
  let best = facing,
    smallest = blaster.assist ? blaster.assistAngle + 1e-6 : -1;
  for (const e of game.enemies) {
    if (e.brain.mode === "spawn") continue;
    const dx = e.pose.x - p.x,
      dz = e.pose.z - p.z,
      angle = Math.atan2(dx, dz),
      off = Math.abs(angDiff(angle, facing));
    if (off <= smallest && Math.hypot(dx, dz) <= blaster.range) {
      smallest = off;
      best = angle;
    }
  }
  return best;
}
export function updateBlaster(game, mv, held) {
  const p = game.player,
    { blaster } = game.tuning;
  // The buffer lets a quick tap register; releasing a hold stops at once.
  if (!held && p.shotBuffer <= 0) return;
  // The sword and dash take priority; no weapon switching is involved.
  if (p.shotCd > 0 || p.atk || p.chip || p.aim || p.dashT > 0) return;
  if (mv.len > 0.2) p.pose.a = Math.atan2(mv.x, mv.z);
  const path = shotPath(
    { x: p.pose.x, z: p.pose.z, a: aimAngle(game, p.pose.a) },
    { ...blaster, lifetime: blaster.range / blaster.speed },
    game.arena,
  );
  game.shots.push(
    new Projectile(path, blaster, { faction: "player", owner: p }),
  );
  const interval = 1 / blaster.fireRate;
  p.shotCd = interval + Math.max(p.shotCd, -1 / 60);
  p.shootT = Math.max(0.15, interval);
  p.shotBuffer = 0;
  game.emit("sound", 700, 0.06, "square", 0.025);
}
