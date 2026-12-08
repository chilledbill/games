import { $ } from "../ui/dom.js";
import { clamp } from "../core/math.js";
import { chipRegistry } from "../config/chips.js";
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
// Upcoming chips in activation order; the special button names the next one.
const SHOWN = 4;
let chipKey = null;
function drawChips(game, full) {
  const { queue } = game.chips,
    aiming = !!game.player.aim?.active;
  $("bBurst").classList.toggle("ready", queue.length > 0 || full);
  const key = queue.join() + aiming;
  if (key === chipKey) return;
  chipKey = key;
  const tag = (text, className = "") =>
    Object.assign(document.createElement("span"), {
      textContent: text,
      className,
    });
  const names = queue.slice(0, SHOWN).map((id) => chipRegistry.get(id).name);
  $("chipList").replaceChildren(
    ...(names.length
      ? names.map((name, i) => tag(name, i ? "" : "next"))
      : [tag("No chips")]),
    ...(queue.length > SHOWN ? [tag(`+${queue.length - SHOWN}`)] : []),
    ...(aiming ? [tag("AIMING · dash cancels", "aiming")] : []),
  );
  $("bBurst").querySelector("span").textContent = names[0] ?? "BURST";
  $("bBurst").classList.toggle("chip", names.length > 0);
}
function drawBoss(game) {
  const boss = game.state === "menu" ? null : game.enemies.find((e) => e.brain.boss);
  $("bossBar").hidden = !boss;
  if (!boss) return;
  $("bossName").textContent = boss.type.toUpperCase();
  $("bossPhase").textContent = "Phase " + boss.brain.phaseOf(boss);
  $("bossHp").style.transform = `scaleX(${boss.health.current / boss.health.max})`;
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
  drawChips(game, P.energy >= playerStats.energyMax);
  drawBoss(game);
  $("dashCd").style.height = clamp(P.dashCd / (dash.cooldown || 1), 0, 1) * 100 + "%";
  $("wave").textContent = game.lab ? "LAB" : "Wave " + Math.max(1, wave);
  $("score").textContent = kos + " KOs";
}
