// Sprite actors: the player (driven by controller.js) and placeholder
// training drones that just hover at the enemy spawn points. No AI.
//
// Sprites are cylindrical billboards: vertical planes turned to face the
// camera's yaw. Their height is stretched by 1/cos(pitch) so they keep their
// pixel proportions under the 35° isometric tilt without leaning into walls.

import { THREE as T } from '../tools/asset-viewer/vendor/engine.js';
import { drawPlayerSheet, drawDroneSheet, createBillboard, createContactShadow } from './sprites.js';

const PITCH_FIX = 1 / Math.cos(35 * Math.PI / 180);

function placeShadow(shadow, world, x, y, z) {
  const g = world.groundAt(x, z, y + 0.05);
  shadow.visible = !!g;
  if (!g) return;
  const h = y - g.y;
  shadow.position.set(x, g.y + 0.015, z);
  shadow.scale.setScalar(Math.max(0.45, 1 - h * 0.22));
  shadow.material.opacity = Math.max(0.25, 1 - h * 0.3);
}

export function createPlayerActor() {
  const sprite = createBillboard(drawPlayerSheet(), 6, 2, 1.2, 1.6);
  sprite.scale.y = PITCH_FIX;
  const shadow = createContactShadow(0.38);
  const root = new T.Group();
  root.add(sprite);
  let t = 0;
  // state: controller state; yaw: camera yaw (radians).
  function sync(state, world, dt, yaw) {
    root.position.set(state.x, state.y, state.z);
    sprite.rotation.y = yaw;
    // Facing relative to the camera: away (back row) or toward it, and
    // whether it points to screen right or left.
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);       // screen right
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);      // screen up (into the scene)
    const dx = Math.sin(state.facing), dz = Math.cos(state.facing);
    const right = dx * rx + dz * rz >= 0, away = dx * fx + dz * fz > 0.05;
    sprite.scale.x = right ? 1 : -1;
    const moving = state.grounded && state.speed > 0.4;
    t += dt * (moving ? 2.4 + state.speed * 0.9 : 2.2);
    const col = !state.grounded ? 3 : moving ? 2 + (Math.floor(t * 2) % 4) : Math.floor(t) % 2;
    sprite.frameAt(col, away ? 1 : 0);
    placeShadow(shadow, world, state.x, state.y, state.z);
  }
  return { root, shadow, sprite, sync };
}

export function createDroneActor(spawn, { hp = 60, name = 'Training drone' } = {}) {
  const sprite = createBillboard(drawDroneSheet(), 4, 1, 1.0, 1.0);
  sprite.scale.y = PITCH_FIX;
  const shadow = createContactShadow(0.32);
  const root = new T.Group();
  root.add(sprite);
  const hover = 0.55, phase = Math.random() * 6;
  const actor = { root, shadow, sprite, spawn, name, hp, maxHp: hp, x: spawn.x, y: spawn.y, z: spawn.z, headY: 1.75 };
  let t = phase;
  actor.sync = (world, dt, yaw, player) => {
    t += dt;
    actor.y = spawn.y + hover + Math.sin(t * 2.2) * 0.08;
    root.position.set(actor.x, actor.y, actor.z);
    sprite.rotation.y = yaw;
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    sprite.scale.x = (player.x - actor.x) * rx + (player.z - actor.z) * rz >= 0 ? 1 : -1;
    sprite.frameAt(Math.floor(t * 6) % 4, 0);
    placeShadow(shadow, world, actor.x, actor.y, actor.z);
  };
  return actor;
}
