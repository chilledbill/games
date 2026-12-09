/**
 * Game flow: starting a mode, resetting it, and the per-frame update.
 *
 * `updateGame` is the heart of the simulation. Read it top to bottom to see
 * what happens each frame and in which order.
 */
import { game, isTestMode, MODE_LAB } from './GameState.js';
import { readMoveDirection, input } from './Input.js';
import { BALANCE, SCENE, tuning } from '../config/Balance.js';
import {
  TEST_FIGHTS,
  TEST_DROP_HEIGHT,
  TEST_DROP_STAGGER,
  FIGHT_START_ENEMIES,
} from '../config/Stages.js';
import { Player } from '../entities/Player.js';
import { createEnemy } from '../entities/EnemyRegistry.js';
import { updateEnemy } from '../systems/Physics.js';
import { updateAttackCoordinator } from '../systems/AttackCoordinator.js';
import { updateHazards, newBarrel } from '../systems/Hazards.js';
import { SPIKE_PHASE } from '../systems/Spikes.js';
import { updateCloth } from '../systems/Cloth.js';
import {
  resetLeaves,
  updateLeaves,
  resetScenery,
  updateScenery,
  resetGarden,
  updateGarden,
} from '../systems/Ambient.js';
import { refreshTuningPanel } from '../tools/TuningPanel.js';

const { left: LEFT, right: RIGHT } = SCENE;
/** Seconds the screen fades when walking between the lab's two areas. */
const AREA_FADE_TIME = 0.3;
/** Screen shake lost per second. */
const SHAKE_DECAY_PER_SECOND = 18;

/** Fresh statistics for a test fight. */
function newStats() {
  return {
    time: 0,
    defeats: {},
    wallHits: 0,
    spikeHits: 0,
    explosions: 0,
    chains: 0,
    dealt: 0,
    taken: {},
    uses: { gust: 0, lift: 0, pull: 0, dodge: 0 },
    air: 0,
  };
}

/** Set up spikes, barrels and enemies for the current test fight (does nothing outside tests). */
function loadTestFight() {
  game.spikes = [];
  game.barrels = [];
  game.arrows = [];
  game.rings = [];
  game.scorch = [];
  game.done = false;
  game.stats = newStats();
  if (!isTestMode()) return;
  const fight = TEST_FIGHTS[game.mode];
  game.area = 0;
  game.foes = fight.foes.map(([x, y, kind], index) =>
    createEnemy(kind, x, y, TEST_DROP_HEIGHT + index * TEST_DROP_STAGGER)
  );
  game.spikes = fight.spikes.map(([x0, x1, y0, y1, type, buttonX, buttonY]) => ({
    x0,
    x1,
    y0,
    y1,
    type,
    bx: buttonX,
    by: buttonY,
    phase: SPIKE_PHASE.DOWN,
    timer: tuning.spikeRest,
    op: null,
  }));
  game.barrels = fight.barrels.map(([type, x, y]) => newBarrel(type, x, y));
}

/** Start the current mode over: player, enemies, hazards and scenery. */
export function resetGame() {
  resetLeaves();
  resetScenery();
  resetGarden();
  if (!game.lab) game.area = 0;
  refreshTuningPanel();
  game.player = new Player();
  game.attacker = null;
  game.attackWait = BALANCE.enemies.attackWaitAtStart;
  game.foes = FIGHT_START_ENEMIES.map(([x, y, kind, dropHeight]) =>
    createEnemy(kind, x, y, dropHeight)
  );
  if (game.lab) game.foes = [];
  loadTestFight();
  game.parts = [];
  game.texts = [];
  game.winds = [];
  game.shake = 0;
  game.stop = 0;
  game.t = 0;
  game.chain = 0;
  game.chainTime = 0;
  game.kos = 0;
}

/**
 * Switch to a mode ('lab', 'fight', 'A', 'B' or 'C') and restart it.
 * Also updates the page's body classes so the CSS can show the right panels.
 */
export function setMode(mode) {
  game.mode = mode;
  game.lab = mode === MODE_LAB;
  const classes = document.body.classList;
  classes.toggle('test', isTestMode());
  classes.toggle('lab', game.lab || isTestMode());
  // Sliders start hidden on phones and in tests.
  classes.toggle('closed', input.touchMode || isTestMode());
  for (const button of document.querySelectorAll('#modes [data-m]')) {
    button.classList.toggle('sel', button.dataset.m === mode);
  }
  resetGame();
}

/** Walk into the other lab area. */
function changeArea(nextArea, playerX) {
  game.area = nextArea;
  game.player.x = playerX;
  game.fade = AREA_FADE_TIME;
  game.winds = [];
  game.parts = [];
  resetLeaves();
  refreshTuningPanel();
}

/**
 * Advance the whole game by `dt` seconds.
 * Order matters: player first, then enemy AI and physics, then hazards, then
 * visuals that react to everything that just happened.
 */
export function updateGame(dt) {
  game.t += dt;
  game.shake = Math.max(0, game.shake - dt * SHAKE_DECAY_PER_SECOND);
  // Hit-stop: the world freezes for a few frames after a heavy hit.
  if (game.stop > 0) {
    game.stop -= dt;
    return;
  }
  const player = game.player;
  player.update(dt, readMoveDirection());

  updateAttackCoordinator(dt);
  for (const enemy of game.foes) {
    updateEnemy(enemy, dt);
  }
  updateHazards(dt);

  updateCloth(dt);
  updateLeaves(dt);
  if (game.area) updateGarden(dt);
  else updateScenery(dt);
  game.fade -= dt;

  if (game.lab) {
    // Walk off the edge of the street or garden to change area.
    if (game.area === 0 && player.x >= RIGHT - 4 && player.moveX > 0) changeArea(1, LEFT + 8);
    else if (game.area === 1 && player.x <= LEFT + 4 && player.moveX < 0) changeArea(0, RIGHT - 8);
  }

  if (game.chainTime > 0) {
    game.chainTime -= dt;
    if (game.chainTime <= 0) game.chain = 0;
  }
  for (const part of game.parts) {
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.life -= dt;
  }
  game.parts = game.parts.filter((part) => part.life > 0);
  for (const note of game.texts) {
    note.y -= 18 * dt;
    note.life -= dt;
  }
  game.texts = game.texts.filter((note) => note.life > 0);
}
