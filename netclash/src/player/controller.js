import { PlayerDamageReceiver } from "./damageReceiver.js";
import { Entity } from "../entities/Entity.js";
import { Transform, attachBody } from "../components/body.js";
import { angDiff } from "../core/math.js";
import { collide } from "../world/arena.js";
import { playerStats as defaults } from "../config/player.js";
import { beginSword, updateSword } from "./sword.js";
import { beginDash, updateDash } from "./dash.js";
import { beginBurst } from "./burst.js";
import { updateBlaster } from "./blaster.js";
export function createPlayer(stats = defaults) {
  const p = new Entity();
  p.attach("receiver", new PlayerDamageReceiver());
  attachBody(
    p,
    new Transform(0, 0, Math.PI / 4),
    stats.hp,
    stats.radius,
  );
  return Object.assign(p, {
    energy: 0,
    inv: 0,
    dashT: 0,
    dashCd: 0,
    atk: null,
    combo: 0,
    comboT: 0,
    buffer: 0,
    walk: 0,
    perfect: false,
    shotCd: 0,
    shotBuffer: 0,
    shootT: 0,
  });
}
export function act(game, action, movement) {
  if (game.state !== "play") return;
  if (action === "atk") game.player.buffer = game.tuning.sword.buffer;
  if (action === "dash") beginDash(game, movement);
  if (action === "burst") beginBurst(game);
  if (action === "shot") game.player.shotBuffer = 0.1;
}
export function updatePlayer(game, dt, mv, held, shooting = false) {
  const p = game.player,
    { player: playerStats, sword } = game.tuning;
  p.inv -= dt;
  p.dashCd -= dt;
  p.buffer -= dt;
  p.comboT -= dt;
  p.shotCd -= dt;
  p.shotBuffer -= dt;
  p.shootT -= dt;
  if (held && p.buffer <= 0) p.buffer = sword.holdBuffer;
  if (p.buffer > 0 && !p.atk && p.dashT <= 0) beginSword(game, mv);
  updateBlaster(game, mv, shooting);
  let vx = 0,
    vz = 0;
  if (p.dashT > 0 || p.atk) {
    const speed = p.dashT > 0 ? updateDash(game, dt) : updateSword(game, dt);
    vx = Math.sin(p.pose.a) * speed;
    vz = Math.cos(p.pose.a) * speed;
  } else if (mv.len) {
    const speed =
      playerStats.speed *
      (p.shootT > 0 ? game.tuning.blaster.moveMultiplier : 1);
    vx = mv.x * speed;
    vz = mv.z * speed;
    p.pose.a +=
      angDiff(Math.atan2(mv.x, mv.z), p.pose.a) *
      Math.min(1, dt * playerStats.turnSpeed);
    p.walk += dt * 13 * mv.len;
  }
  p.motion.advance(p.pose, vx, vz, dt, playerStats.drag);
  collide(p.pose, p.collider.radius, game.arena);
  p.update(game, dt);
}
