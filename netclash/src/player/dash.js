export function beginDash(game, mv) {
  const p = game.player,
    { dash } = game.tuning;
  // While targeting, dash only cancels. The chip stays in the queue.
  if (p.aim) {
    p.aim = null;
    p.chipBuffer = 0;
    game.emit("number", p.pose, "CANCEL", "#9fc4ff");
    return;
  }
  if (p.dashCd > 0) return;
  if (mv.len > 0.2) p.pose.a = Math.atan2(mv.x, mv.z);
  p.atk = null;
  p.chip = null; // an unfired chip is not consumed
  p.chipBuffer = 0;
  p.dashT = dash.duration;
  p.dashCd = dash.cooldown;
  p.inv = Math.max(p.inv, dash.invulnerability);
  p.perfect = false;
  game.emit("sound", 500, 0.12, "sine", 0.06, 2);
}
export function updateDash(game, dt) {
  game.player.dashT -= dt;
  game.emit("ghost", game.player.pose);
  return game.tuning.dash.speed;
}
