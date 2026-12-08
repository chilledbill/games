import { chipColor } from "./chipFx.js";
import { T, scene, renderer, camera, camOff, buildArena, flat } from "./scene.js";
import { drawDebug } from "./debugView.js";
import { drawChipMarkers, clearChipMarkers } from "./chipView.js";
import { drawStateLabels } from "./stateLabels.js";
import { drawPlayer } from "./playerView.js";
import { makeEnemyView, drawEnemy, dropEnemy } from "./enemyView.js";
import { drop, clearEffects } from "./effects.js";
import { drawTerrain } from "./terrainView.js";
import { buildAnchor } from "./models/ballast.js";
import { rand } from "../core/math.js";
const enemies = new Map(),
  shots = new Map(),
  look = new T.Vector3();
let shake = 0;
export function addShake(amount) {
  shake = Math.max(shake, amount);
}
export function resetView() {
  clearEffects();
  clearChipMarkers();
  shake = 0;
  for (const view of enemies.values()) dropEnemy(view);
  enemies.clear();
  for (const mesh of shots.values()) drop(mesh);
  shots.clear();
}
// A chip's projectile: bright core, coloured halo and a tail behind it.
function chipShot(s, core) {
  const color = chipColor[s.look.chip],
    size = s.look.size,
    group = new T.Group();
  const halo = new T.Mesh(
    new T.SphereGeometry(size * 1.8, 12, 8),
    flat(color, 0.45),
  );
  halo.material.blending = T.AdditiveBlending;
  group.add(core, halo);
  if (s.look.chip !== "minibomb") {
    core.material.color.setHex(0xffffff);
    const geometry = new T.ConeGeometry(size * 1.3, size * 9, 10, 1, true);
    geometry.rotateX(-Math.PI / 2); // tip points backwards
    geometry.translate(0, 0, -size * 4.5);
    const tail = new T.Mesh(geometry, flat(color, 0.55));
    tail.material.blending = T.AdditiveBlending;
    group.add(tail);
  }
  return group;
}
export function draw(game, dt, moving) {
  buildArena(game.arena);
  drawTerrain(game.arena);
  for (const [e, v] of enemies)
    if (e.destroyed) {
      dropEnemy(v);
      enemies.delete(e);
    }
  for (const e of game.enemies) {
    const previous = enemies.get(e);
    if (
      !previous ||
      previous.visual !== e.config.visual ||
      previous.color !== e.config.color ||
      previous.radius !== e.collider.radius
    ) {
      if (previous) dropEnemy(previous);
      enemies.set(e, makeEnemyView(e));
    }
    drawEnemy(enemies.get(e), e, game);
  }
  for (const [s, m] of shots)
    if (s.destroyed) {
      drop(m);
      shots.delete(s);
    }
  for (const s of game.shots) {
    if (s.destroyed) continue;
    if (!shots.has(s)) {
      let m = new T.Mesh(
        s.look?.wave
          ? new T.BoxGeometry(s.look.width, 0.4, 0.3)
          : new T.SphereGeometry(
              s.look?.size ?? (s.faction === "player" ? 0.13 : 0.22),
              10,
              8,
            ),
        new T.MeshBasicMaterial({
          color:
            s.look?.color ?? (s.faction === "player" ? 0x9ffcff : 0xffd24a),
        }),
      );
      if (s.look?.chip) m = chipShot(s, m);
      if (s.look?.anchor) {
        // Flies flat, crown first.
        drop(m);
        const anchor = buildAnchor();
        anchor.scale.setScalar(2.2);
        anchor.rotation.x = -Math.PI / 2;
        m = new T.Group();
        m.add(anchor);
      }
      m.rotation.y = s.pose.a;
      scene.add(m);
      shots.set(s, m);
    }
    shots.get(s).position.set(s.pose.x, s.height ?? 0.9, s.pose.z);
    if (s.look?.chip === "minibomb") shots.get(s).rotation.x += dt * 11;
    if (s.look?.anchor) shots.get(s).children[0].rotation.z += dt * 18;
  }
  const P = game.player;
  drawPlayer(P, moving && !P.atk && game.state === "play", game.tuning.chips);
  look.lerp(new T.Vector3(P.pose.x, 0, P.pose.z), Math.min(1, dt * 8));
  shake = Math.max(0, shake - dt * 1.4);
  camera.position.copy(look).add(camOff);
  camera.lookAt(look);
  camera.position.x += rand(-shake, shake) * 0.6;
  camera.position.y += rand(-shake, shake) * 0.6;
  drawChipMarkers(game);
  drawDebug(game);
  camera.updateMatrixWorld();
  drawStateLabels(game);
  renderer.render(scene, camera);
}
