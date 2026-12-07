import { Game } from "./Game.js";
import { createControls } from "../input/controls.js";
import { act } from "../player/controller.js";
import { unlock, beep } from "../audio/sound.js";
import { $ } from "../ui/dom.js";
import { banner, drawHud, showGame, showOver, resetHud } from "../ui/hud.js";
import { draw, addShake, resetView } from "../rendering/view.js";
import { effectsByName, updateFx } from "../rendering/effects.js";
export function startApp() {
  const events = {
    ...effectsByName,
    sound: beep,
    banner,
    over: showOver,
    shake: addShake,
    vibrate: (ms) => navigator.vibrate?.(ms),
    reset: () => {
      resetView();
      resetHud();
    },
  };
  const game = new Game((event, ...args) => events[event](...args));
  function start() {
    unlock();
    game.reset();
    showGame();
  }
  const controls = createControls(
    (action) => act(game, action, controls.movement()),
    start,
    () => game.state === "play",
  );
  $("go").onclick = start;
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
    last = now;
    controls.poll();
    const movement = controls.movement();
    if (game.tick(dt, movement, controls.attackHeld())) updateFx(dt);
    draw(game, dt, movement.len);
    drawHud(game, dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
