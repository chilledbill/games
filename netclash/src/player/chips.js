// Temporary testing system: a freely editable queue, used front to back.
import { chipRegistry, defaultLoadout } from "../config/chips.js";
import { rect, sector, circle, shotPath } from "../combat/geometry.js";
import { strikeBodies } from "../combat/attack.js";
import { Projectile } from "../combat/Projectile.js";
import { Bomb } from "../combat/Bomb.js";
import { angDiff } from "../core/math.js";

const BUFFER = 0.25;

export function createChipState() {
  return { loadout: [...defaultLoadout], queue: [...defaultLoadout] };
}
// What the player arranged; `refillChips` brings used chips back.
export function setQueue(game, ids) {
  const known = ids.filter((id) => chipRegistry.has(id));
  game.chips.loadout = [...known];
  game.chips.queue = [...known];
}
export function refillChips(game) {
  game.chips.queue = [...game.chips.loadout];
}
// Drops anything not yet fired. Nothing is consumed.
export function cancelChip(game) {
  const p = game.player;
  p.chip = p.aim = null;
  p.chipBuffer = 0;
}
export function pressChip(game) {
  const p = game.player;
  if (p.aim) return;
  if (!game.chips.queue.length) {
    game.emit("banner", "NO CHIPS");
    return;
  }
  p.chipBuffer = BUFFER;
}

function assistAngle(game, facing, chip) {
  const p = game.player.pose,
    reach = chip.range ?? chip.length;
  let best = facing,
    smallest = chip.assist > 0 ? chip.assist + 1e-6 : -1;
  for (const e of game.enemies) {
    if (e.brain.mode === "spawn") continue;
    const dx = e.pose.x - p.x,
      dz = e.pose.z - p.z,
      angle = Math.atan2(dx, dz),
      off = Math.abs(angDiff(angle, facing));
    if (off <= smallest && Math.hypot(dx, dz) <= reach + e.collider.radius) {
      smallest = off;
      best = angle;
    }
  }
  return best;
}
function begin(game, mv) {
  const p = game.player,
    id = game.chips.queue[0],
    chip = game.tuning.chips[id];
  p.chipBuffer = 0;
  if (!chip) return;
  p.atk = null;
  p.buffer = p.shotBuffer = 0;
  if (mv.len > 0.2) p.pose.a = Math.atan2(mv.x, mv.z);
  if (chip.kind === "bomb") {
    p.aim = { id, t: 0, active: false, x: 0, z: 0 };
    return;
  }
  p.pose.a = assistAngle(game, p.pose.a, chip);
  p.chip = { id, t: 0, fired: 0 };
  game.emit("chipStart", p.pose, id);
}
const ahead = (a, distance) => ({
  x: Math.sin(a) * distance,
  z: Math.cos(a) * distance,
});
// Tap: release before `holdTime` throws straight ahead. Hold: the marker
// appears and the stick steers it. Release throws; dash cancels.
function updateAim(game, dt, mv, held) {
  const p = game.player,
    aim = p.aim,
    chip = game.tuning.chips[aim.id];
  if (held) {
    aim.t += dt;
    if (!aim.active) {
      if (aim.t < chip.holdTime) return;
      aim.active = true;
      Object.assign(
        aim,
        ahead(p.pose.a, Math.min(chip.tapDistance, chip.maxRange)),
      );
      return;
    }
    if (mv.len) {
      aim.x += mv.x * chip.markerSpeed * dt;
      aim.z += mv.z * chip.markerSpeed * dt;
    }
    const length = Math.hypot(aim.x, aim.z);
    if (length > chip.maxRange) {
      aim.x *= chip.maxRange / length;
      aim.z *= chip.maxRange / length;
    }
    return;
  }
  const offset = aim.active ? aim : ahead(p.pose.a, chip.tapDistance);
  const target = aimTarget(game, offset);
  if (Math.hypot(offset.x, offset.z) > 0.05)
    p.pose.a = Math.atan2(offset.x, offset.z);
  p.aim = null;
  p.chip = { id: aim.id, t: 0, fired: 0, target };
  game.emit("chipStart", p.pose, aim.id);
}
// Where a throw with this offset lands, kept inside the walls.
export function aimTarget(game, offset) {
  const { halfX, halfZ } = game.arena,
    p = game.player.pose;
  return {
    x: Math.max(-halfX, Math.min(halfX, p.x + offset.x)),
    z: Math.max(-halfZ, Math.min(halfZ, p.z + offset.z)),
  };
}
function fire(game, config, use) {
  const p = game.player,
    // Tags hits with their chip, for impact feedback.
    chip = { ...config, fx: use.id };
  if (chip.kind === "slash") {
    const area =
      chip.shape === "rect"
        ? rect(chip.length, chip.width / 2)
        : sector(chip.range, chip.arc);
    game.emit("chipFire", p.pose, use.id, area, 0);
    strikeBodies(game, p.pose, area, chip);
  } else if (chip.kind === "bomb") {
    game.shots.push(new Bomb(p.pose, use.target, chip));
    game.emit("chipFire", p.pose, use.id, null, 0);
  } else {
    const path = shotPath(
      p.pose,
      { ...chip, lifetime: chip.range / chip.speed },
      game.arena,
    );
    const shot = new Projectile(path, chip, {
      faction: "player",
      owner: p,
      onImpact: chip.splash > 0 ? splash : null,
    });
    shot.look = { color: chip.color, size: chip.size, chip: use.id };
    game.shots.push(shot);
    game.emit("chipFire", p.pose, use.id, null, use.fired - 1);
    game.emit("shake", chip.damage >= 40 ? 0.22 : 0.06);
  }
}
// Everything near the target that was struck directly, but not that target.
function splash(game, target, attack) {
  const centre = { x: target.pose.x, z: target.pose.z, a: 0 };
  game.emit("explosion", centre, attack.splash, attack.fx);
  strikeBodies(game, centre, circle(attack.splash), attack, target);
}
function consume(game, id) {
  const { queue } = game.chips;
  if (queue[0] === id) queue.shift();
  game.emit(
    "chipCall",
    game.player.pose,
    chipRegistry.get(id).name.toUpperCase(),
    game.tuning.chips[id].damage,
  );
}
function updateUse(game, dt, mv) {
  const p = game.player,
    use = p.chip,
    chip = game.tuning.chips[use.id],
    count = chip.shots ?? 1,
    interval = chip.interval ?? 0;
  use.t += dt;
  if (chip.turnRate && mv.len > 0.2) {
    const off = angDiff(Math.atan2(mv.x, mv.z), p.pose.a),
      step = chip.turnRate * dt;
    p.pose.a += Math.max(-step, Math.min(step, off));
  }
  while (
    use.fired < count &&
    use.t >= chip.windup + use.fired * interval - 1e-9
  ) {
    // Consumed only once the attack really happens.
    if (!use.fired) consume(game, use.id);
    use.fired++;
    fire(game, chip, use);
  }
  if (use.t >= chip.windup + (count - 1) * interval + chip.recovery - 1e-9)
    p.chip = null;
}
export function updateChips(game, dt, mv, held) {
  const p = game.player;
  p.chipBuffer -= dt;
  if (p.chipBuffer > 0 && !p.chip && !p.aim && p.dashT <= 0) begin(game, mv);
  if (p.aim) updateAim(game, dt, mv, held);
  else if (p.chip) updateUse(game, dt, mv);
}
