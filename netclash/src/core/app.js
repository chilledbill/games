import { Game } from "./Game.js";
import { advance } from "./advance.js";
import { createControls } from "../input/controls.js";
import { act } from "../player/controller.js";
import { unlock, beep } from "../audio/sound.js";
import { $ } from "../ui/dom.js";
import {
  banner,
  drawHud,
  showGame,
  showMenu,
  showOver,
  resetHud,
} from "../ui/hud.js";
import { createLabPanel } from "../ui/labPanel.js";
import * as padNav from "../ui/padNav.js";
import { resetEncounter, summonWave } from "../lab/actions.js";
import { draw, addShake, resetView } from "../rendering/view.js";
import { effectsByName, updateFx } from "../rendering/effects.js";
import { setViewInset } from "../rendering/scene.js";
export function startApp() {
  let panel;
  const events = {
    ...effectsByName,
    sound: beep,
    banner,
    over(wave, kos) {
      if (game.lab) banner("DOWN · restore or reset", 3);
      else showOver(wave, kos);
    },
    shake: addShake,
    vibrate: (ms) => navigator.vibrate?.(ms),
    reset: () => {
      resetView();
      resetHud();
    },
  };
  const game = new Game((event, ...args) => events[event](...args));

  // The drawer sits on the right in landscape and across the top in portrait.
  function layout() {
    const side = panel.open && innerWidth > innerHeight;
    const rect = panel.root.getBoundingClientRect();
    const width = side ? rect.width : 0;
    document.body.style.setProperty("--drawer", width + "px");
    // In portrait, nudge the action down out from under the sheet.
    setViewInset(width, panel.open && !side ? rect.bottom / 2 : 0);
  }
  panel = createLabPanel(game, { onToggle: () => layout(), notify: banner });
  addEventListener("resize", layout);

  function enter(mode) {
    unlock();
    panel.setOpen(false);
    document.activeElement?.blur();
    if (mode === "lab") resetEncounter(game);
    else game.reset("survival");
    showGame();
    $("labToggle").hidden = mode !== "lab";
    $("menuButton").hidden = false;
    if (mode === "lab") panel.setOpen(true);
  }
  function toMenu() {
    panel.setOpen(false);
    game.reset("survival");
    game.state = "menu";
    $("labToggle").hidden = $("menuButton").hidden = true;
    showMenu();
  }
  // Controller Start / Retry for whichever mode is on screen.
  const start = () => (game.lab ? resetEncounter(game) : enter(game.mode));

  const overlayShown = () => $("over").style.display !== "none";
  const ui = {
    ...padNav,
    menu: () =>
      overlayShown() ? $("over") : panel.open ? panel.root : null,
    back(isStart) {
      if (overlayShown()) {
        if (isStart) padNav.activate($("over"));
      } else panel.setOpen(false);
    },
    // Select button: lab drawer in the lab, main menu in survival.
    secondary() {
      if (game.lab) panel.toggle();
      else if (game.state !== "menu") toMenu();
    },
    start() {
      if (game.lab) panel.setOpen(true);
    },
    wave() {
      if (game.lab && !overlayShown()) summonWave(game);
    },
    toggle() {
      if (game.lab && !overlayShown()) panel.toggle();
    },
  };
  const controls = createControls(
    (action) => act(game, action, controls.movement()),
    start,
    () => game.state === "play",
    ui,
  );
  $("go").onclick = () =>
    enter(game.state === "over" ? game.mode : "survival");
  $("goLab").onclick = () => enter("lab");
  $("toMenu").onclick = toMenu;
  $("menuButton").onclick = toMenu;
  $("labToggle").onclick = (e) => {
    panel.toggle();
    if (e.detail > 0) $("labToggle").blur();
  };
  $("go").textContent = "SURVIVAL";
  $("go").disabled = $("goLab").disabled = false;

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
    last = now;
    controls.poll();
    const movement = controls.movement();
    const effectsTime = advance(
      game,
      dt,
      movement,
      controls.attackHeld(),
      controls.shotHeld(),
    );
    if (effectsTime) updateFx(effectsTime);
    draw(game, dt, movement.len);
    drawHud(game, dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
