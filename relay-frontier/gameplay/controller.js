// Character controller for Relay Frontier.
//
// Pure JavaScript, no Three.js and no DOM. It moves a 0.6 × 1.4 m body
// through the environment collision world (environment-sandbox/collision.js):
// walk with acceleration, slide along walls, follow floors up and down small
// steps, hop, fall off edges and respawn.
//
//   const ctl = createController(env.collision, env.spawns.player);
//   ctl.update(dt, { x, z, jump });   // x/z: world-space move direction, |v| ≤ 1
//   ctl.state                         // { x, y, z, vx, vy, vz, grounded, facing, ... }

export const MOVE = {
  speed: 5,          // m/s at full stick
  accel: 45,         // ground acceleration, m/s²
  airAccel: 16,      // air control, m/s²
  gravity: 28,       // m/s²
  jumpHeight: 0.95,  // clears the 0.75 m floating steps
  coyoteTime: 0.1,   // can still jump this long after walking off a ledge
  jumpBuffer: 0.12,  // a jump pressed this early before landing still fires
  killY: -8,         // respawn below this height
  maxSubstep: 1 / 120,
};

export function createController(world, spawn, options = {}) {
  const p = { ...MOVE, ...options };
  const body = { ...world.body, ...options.body };
  const s = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grounded: false, facing: 0, speed: 0, respawns: 0, floor: null };
  let coyote = 0, buffer = 0, jumpHeld = false;

  function respawn(at = spawn) {
    const g = world.groundAt(at.x, at.z);
    Object.assign(s, { x: at.x, z: at.z, y: g ? g.y : at.y ?? 0, vx: 0, vy: 0, vz: 0, grounded: !!g, floor: g?.box ?? null });
    if (at.facing !== undefined) s.facing = at.facing;
    coyote = 0; buffer = 0;
  }

  const blocked = (x, z, y) => world.hitAt(x, z, y, body);

  function substep(dt, input) {
    // Horizontal velocity eases toward the stick direction.
    let ix = input.x || 0, iz = input.z || 0;
    const len = Math.hypot(ix, iz);
    if (len > 1) { ix /= len; iz /= len; }
    const tx = ix * p.speed, tz = iz * p.speed, a = (s.grounded ? p.accel : p.airAccel) * dt;
    const dx = tx - s.vx, dz = tz - s.vz, dl = Math.hypot(dx, dz);
    if (dl <= a) { s.vx = tx; s.vz = tz; } else { s.vx += dx / dl * a; s.vz += dz / dl * a; }

    // Move one axis at a time so the body slides along walls.
    const nx = s.x + s.vx * dt;
    if (!blocked(nx, s.z, s.y)) s.x = nx; else s.vx = 0;
    const nz = s.z + s.vz * dt;
    if (!blocked(s.x, nz, s.y)) s.z = nz; else s.vz = 0;

    // Jump (buffered, with coyote time).
    if (buffer > 0 && (s.grounded || coyote > 0)) {
      s.vy = Math.sqrt(2 * p.gravity * p.jumpHeight);
      s.grounded = false; coyote = 0; buffer = 0;
    }

    if (s.grounded) {
      // Stick to the floor: follow it up or down by at most one step.
      const g = world.groundAt(s.x, s.z, s.y + body.step);
      if (g && s.y - g.y <= body.step) { s.y = g.y; s.floor = g.box; }
      else { s.grounded = false; coyote = p.coyoteTime; s.vy = 0; }
    } else {
      s.vy -= p.gravity * dt;
      const ny = s.y + s.vy * dt;
      if (s.vy > 0 && blocked(s.x, s.z, ny)) s.vy = 0;   // bumped a ceiling
      else s.y = ny;
      if (s.vy <= 0) {
        // Land on the highest floor within a step above the feet, so a hop
        // that reaches a ledge's lip still lands on top.
        const g = world.groundAt(s.x, s.z, s.y + body.step);
        if (g && s.y <= g.y + 1e-4 && !blocked(s.x, s.z, g.y)) {
          s.y = g.y; s.vy = 0; s.grounded = true; s.floor = g.box;
        }
      }
      coyote = Math.max(0, coyote - dt);
    }

    if (s.y < p.killY) { s.respawns++; respawn(); }
  }

  function update(dt, input = {}) {
    dt = Math.min(dt, 0.1); // ignore long pauses (tab switches)
    if (input.jump && !jumpHeld) buffer = p.jumpBuffer;
    jumpHeld = !!input.jump;
    const n = Math.max(1, Math.ceil(dt / p.maxSubstep));
    for (let i = 0; i < n; i++) {
      substep(dt / n, input);
      buffer = Math.max(0, buffer - dt / n);
    }
    s.speed = Math.hypot(s.vx, s.vz);
    if (s.speed > 0.2) s.facing = Math.atan2(s.vx, s.vz);
    return s;
  }

  respawn();
  return { state: s, update, respawn, params: p, body };
}
