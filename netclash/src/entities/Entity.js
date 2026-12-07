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
  update(game, dt) {
    for (const part of this.components.values()) {
      if (this.destroyed) break;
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
