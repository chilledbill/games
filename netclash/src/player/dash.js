import { dash } from "../config/player.js";
export function beginDash(game, mv) {
  const p = game.player;
  if (p.dashCd > 0) return;
  if (mv.len > 0.2) p.pose.a = Math.atan2(mv.x, mv.z);
  p.atk = null;
  p.dashT = dash.duration;
  p.dashCd = dash.cooldown;
  p.inv = Math.max(p.inv, dash.invulnerability);
  p.perfect = false;
  game.emit("sound", 500, 0.12, "sine", 0.06, 2);
}
export function updateDash(game, dt) {
  game.player.dashT -= dt;
  game.emit("ghost", game.player.pose);
  return dash.speed;
}
