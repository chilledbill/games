import { $ } from "../ui/dom.js";
import { clamp } from "../core/math.js";
let bannerT = 0,
  retryTimer;
export function resetHud() {
  clearTimeout(retryTimer);
  bannerT = 0;
  $("banner").style.opacity = 0;
}
export function showGame() {
  $("over").style.display = "none";
}
export function showMenu() {
  clearTimeout(retryTimer);
  $("title").textContent = "NETWORK BATTLE";
  $("desc").innerHTML = intro;
  $("go").textContent = "SURVIVAL";
  $("goLab").hidden = false;
  $("toMenu").hidden = true;
  $("over").style.display = "flex";
}
const intro = $("desc").innerHTML;
export function showOver(wave, kos) {
  $("title").textContent = "DOWN";
  $("desc").textContent = `You reached wave ${wave} with ${kos} KOs.`;
  $("go").textContent = "RETRY";
  $("goLab").hidden = true;
  $("toMenu").hidden = false;
  retryTimer = setTimeout(() => {
    $("over").style.display = "flex";
  }, 600);
}
export function banner(t, s = 1.4) {
  $("banner").textContent = t;
  $("banner").style.opacity = 1;
  bannerT = s;
}
export function drawHud(game, dt) {
  const { wave, kos, player: P } = game,
    { player: playerStats, dash } = game.tuning;
  if (bannerT > 0) {
    bannerT -= dt;
    if (bannerT <= 0) $("banner").style.opacity = 0;
  }
  $("hp").style.transform = `scaleX(${P.health.current / P.health.max})`;
  $("en").style.transform = `scaleX(${P.energy / playerStats.energyMax})`;
  $("en").classList.toggle("full", P.energy >= playerStats.energyMax);
  $("bBurst").classList.toggle("ready", P.energy >= playerStats.energyMax);
  $("dashCd").style.height = clamp(P.dashCd / (dash.cooldown || 1), 0, 1) * 100 + "%";
  $("wave").textContent = game.lab ? "LAB" : "Wave " + Math.max(1, wave);
  $("score").textContent = kos + " KOs";
}
