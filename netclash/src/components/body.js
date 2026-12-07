export class Transform {
  constructor(x = 0, z = 0, a = 0) {
    Object.assign(this, { x, z, a });
  }
}
export class Movement {
  vx = 0;
  vz = 0;
  advance(pose, x, z, dt, drag) {
    pose.x += (x + this.vx) * dt;
    pose.z += (z + this.vz) * dt;
    const damp = Math.exp(-drag * dt);
    this.vx *= damp;
    this.vz *= damp;
  }
  push(pose, origin, strength) {
    const dx = pose.x - origin.x,
      dz = pose.z - origin.z,
      l = Math.hypot(dx, dz) || 1;
    this.vx += (dx / l) * strength;
    this.vz += (dz / l) * strength;
  }
}
export class Health {
  constructor(max) {
    this.max = max;
    this.current = max;
  }
  damage(amount) {
    this.current = Math.max(0, this.current - amount);
  }
  heal(amount) {
    this.current = Math.min(this.max, this.current + amount);
  }
}
export function attachBody(entity, pose, hp, radius) {
  entity.attach("pose", pose);
  entity.attach("motion", new Movement());
  entity.attach("health", new Health(hp));
  entity.attach("collider", { radius });
}
