import { T, scene, renderer, camera, camOff, buildArena } from "./scene.js";
import { drawDebug } from "./debugView.js";
import { drawChipMarkers, clearChipMarkers } from "./chipView.js";
import { drawStateLabels } from "./stateLabels.js";
import { drawPlayer } from "./playerView.js";
import { makeEnemyView, drawEnemy, dropEnemy } from "./enemyView.js";
import { drop, clearEffects } from "./effects.js";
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
export function draw(game, dt, moving) {
  buildArena(game.arena);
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
      const m = new T.Mesh(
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
      m.rotation.y = s.pose.a;
      scene.add(m);
      shots.set(s, m);
    }
    shots.get(s).position.set(s.pose.x, s.height ?? 0.9, s.pose.z);
  }
  const P = game.player;
  drawPlayer(P, moving && !P.atk && game.state === "play");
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
