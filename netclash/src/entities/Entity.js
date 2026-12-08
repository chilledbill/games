export class Entity {
  components = new Map();
  destroyed = false;
  attach(name, component) {
    if (this.destroyed || name in this)
      throw new Error("Invalid component slot: " + name);
    this[name] = component;
    this.components.set(name, component);
    component.init?.(this);
    return component;
  }
  // `skip` names one slot to leave frozen for this tick.
  update(game, dt, skip) {
    for (const [name, part] of this.components) {
      if (this.destroyed) break;
      if (name === skip) continue;
      part.update?.(this, game, dt);
    }
  }
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const part of [...this.components.values()].reverse())
      part.destroy?.(this);
    this.components.clear();
  }
}
