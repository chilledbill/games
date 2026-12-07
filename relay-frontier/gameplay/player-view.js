// Placeholder 3D body for the player: 0.6 m wide, 1.4 m tall, with a visor
// so you can see which way it faces, and a blob shadow on the floor below.
// Swap this for the real character later; it only reads controller state.

import { THREE as T } from '../tools/asset-viewer/vendor/engine.js';

export function createPlayerView() {
  const root = new T.Group();
  root.name = 'player';
  const rig = new T.Group();
  const suit = new T.MeshStandardMaterial({ color: 0xe9f3ff, roughness: 0.45, metalness: 0.1 });
  const trim = new T.MeshStandardMaterial({ color: 0x2b3f86, roughness: 0.5, metalness: 0.3 });
  const glow = new T.MeshStandardMaterial({ color: 0x29edff, emissive: 0x12dffa, emissiveIntensity: 1.6 });

  const torso = new T.Mesh(new T.CapsuleGeometry(0.26, 0.42, 4, 12), suit);
  torso.position.y = 0.62;
  const belt = new T.Mesh(new T.CylinderGeometry(0.275, 0.275, 0.08, 16), trim);
  belt.position.y = 0.5;
  const head = new T.Mesh(new T.SphereGeometry(0.22, 18, 14), suit);
  head.position.y = 1.16;
  const visor = new T.Mesh(new T.BoxGeometry(0.3, 0.1, 0.12), glow);
  visor.position.set(0, 1.18, 0.17);
  const pack = new T.Mesh(new T.BoxGeometry(0.3, 0.32, 0.14), trim);
  pack.position.set(0, 0.74, -0.25);
  const legs = [-0.11, 0.11].map(x => {
    const leg = new T.Mesh(new T.CapsuleGeometry(0.085, 0.24, 3, 8), trim);
    leg.position.set(x, 0.2, 0);
    return leg;
  });
  rig.add(torso, belt, head, visor, pack, ...legs);
  rig.traverse(o => { if (o.isMesh) o.castShadow = false; });
  root.add(rig);

  const shadow = new T.Mesh(new T.CircleGeometry(0.34, 24),
    new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = 2;

  let t = 0;
  // world: collision world (for the shadow's floor), dt in seconds.
  function sync(state, world, dt) {
    t += dt * (state.grounded ? state.speed * 2.2 : 0);
    root.position.set(state.x, state.y, state.z);
    // Turn smoothly toward the facing direction.
    let d = state.facing - rig.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    rig.rotation.y += d * Math.min(1, dt * 14);
    // Simple walk bob and leg swing; a crouch-stretch in the air.
    const moving = state.grounded && state.speed > 0.3;
    rig.position.y = moving ? Math.abs(Math.sin(t)) * 0.05 : 0;
    legs[0].rotation.x = moving ? Math.sin(t) * 0.6 : 0;
    legs[1].rotation.x = moving ? -Math.sin(t) * 0.6 : 0;
    rig.scale.y = state.grounded ? 1 : 1 + Math.max(-0.08, Math.min(0.08, state.vy * 0.012));
    const g = world.groundAt(state.x, state.z, state.y + 0.05);
    shadow.visible = !!g;
    if (g) {
      shadow.position.set(state.x, g.y + 0.02, state.z);
      const h = state.y - g.y;
      shadow.scale.setScalar(Math.max(0.5, 1 - h * 0.25));
      shadow.material.opacity = 0.38 * Math.max(0.3, 1 - h * 0.3);
    }
  }

  return { root, shadow, sync };
}
