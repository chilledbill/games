/**
 * Entry point: wires the pieces together and runs the frame loop.
 *
 * Each frame: update the simulation (core/Game.js), then draw it
 * (rendering/Renderer.js). Nothing in the simulation draws anything.
 */
import { game, MAX_FRAME_TIME } from './core/GameState.js';
import { unlockAudio } from './core/Audio.js';
import { bindControls, input } from './core/Input.js';
import { resetGame, setMode, updateGame } from './core/Game.js';
import { castGust } from './abilities/Gust.js';
import { castUpdraft } from './abilities/Updraft.js';
import { castPull } from './abilities/Pull.js';
import { startDodge } from './abilities/Dodge.js';
import { tuning } from './config/Balance.js';
import { initTuningPanel } from './tools/TuningPanel.js';
import { draw } from './rendering/Renderer.js';
import { ui, setUI } from './rendering/HUD.js';

/** Mode to open with, chosen by the page address (#lab, #fight, #b, #c). Default is test fight A. */
const START_MODES = { '#lab': 'lab', '#fight': 'fight', '#b': 'B', '#c': 'C' };

bindControls({
  gust: castGust,
  updraft: castUpdraft,
  pull: castPull,
  dodge: startDodge,
  reset: resetGame,
  toggleHitZones: () => {
    game.showZone = !game.showZone;
  },
});
initTuningPanel();

// Mode bar buttons.
for (const button of document.querySelectorAll('#modes [data-m]')) {
  button.addEventListener('click', () => {
    button.blur();
    unlockAudio();
    setMode(button.dataset.m);
  });
}

// UI style switch (button and the U key).
document.getElementById('uiBtn').addEventListener('click', (event) => {
  event.target.blur();
  setUI(!ui.newUI);
});
addEventListener('keydown', (event) => {
  if (event.code === 'KeyU' && !event.repeat) setUI(!ui.newUI);
});
setUI(ui.newUI);

// Read-only handle for automated tests and debugging in the browser console.
window.__wn = { game, tuning, input };

let lastFrameTime = 0;
function frame(now) {
  const dt = Math.min(MAX_FRAME_TIME, (now - lastFrameTime) / 1000 || 0);
  lastFrameTime = now;
  updateGame(dt);
  draw();
  requestAnimationFrame(frame);
}

setMode(START_MODES[location.hash] || 'A');
requestAnimationFrame(frame);
