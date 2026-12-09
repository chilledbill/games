/**
 * Draws one frame of the scene from the current game state.
 *
 * Reads `game`; never changes gameplay. Drawing order is: backdrop, ground
 * hazards, then everything that stands on the street sorted by depth (y) so
 * nearer things cover farther ones, then air effects, then the HUD.
 */
import { game } from '../core/GameState.js';
import { rand } from '../core/MathUtil.js';
import { BALANCE, SCENE, tuning } from '../config/Balance.js';
import { STATE, isBrute, isMonk, isArcher, isThug } from '../entities/EnemyTypes.js';
import { g, rect, text, blit, shadow } from './Canvas.js';
import { ninja, thugs } from './Sprites.js';
import {
  bg,
  bg2,
  drawBackScenery,
  drawGarden,
  drawGardenAir,
  drawLeaf,
  drawBreezes,
} from './Scenery.js';
import { drawGroundHazards, drawLever, drawBarrel, drawBow, drawAirHazards } from './HazardView.js';
import {
  drawCloth,
  drawTails,
  drawParticles,
  drawPullEffect,
  drawUpdraftEffect,
  drawGustEffect,
} from './Effects.js';
import { drawClassicHUD, present, ui } from './HUD.js';
import { SPIKE_TYPE_BUTTON } from '../systems/Spikes.js';

const { width: W, height: H, left: LEFT, right: RIGHT } = SCENE;
const SCARF_COLORS = ['#3ee6c1', '#3ee6c1', '#1f9c8b'];

/** Draw the whole frame: scene first, then the HUD, then scale up to the screen. */
export function draw() {
  const player = game.player;
  g.save();
  rect('#0b0a14', 0, 0, W, H);
  if (game.shake > 0) {
    const amount = game.shake * tuning.shake;
    g.translate(Math.round(rand(-amount, amount)), Math.round(rand(-amount, amount) / 2));
  }
  if (game.area) {
    g.drawImage(bg2, 0, 0);
    drawGarden();
  } else {
    g.drawImage(bg, 0, 0);
    drawBackScenery();
  }
  if (game.showZone) drawHitZones(player);

  drawGroundHazards();
  if (!game.lab && player.hp > 0) drawLaunchRangeMarker(player);
  for (const leaf of game.leaves) {
    if (leaf.z <= 0) drawLeaf(leaf);
  }

  const drawables = [
    { y: player.y, me: true },
    ...game.barrels.map((barrel) => ({ y: barrel.y, barrel })),
    ...game.spikes
      .filter((patch) => patch.type === SPIKE_TYPE_BUTTON)
      .map((patch) => ({ y: patch.by, lever: patch })),
    ...game.foes,
  ].sort((a, b) => a.y - b.y);
  for (const item of drawables) {
    if (item.barrel) drawBarrel(item.barrel);
    else if (item.lever) drawLever(item.lever);
    else if (item.me) drawPlayer(player);
    else drawEnemy(item);
  }

  drawAirHazards();
  drawParticles();
  drawPullEffect(player);
  drawUpdraftEffect(player);
  drawGustEffect(player);
  for (const leaf of game.leaves) {
    if (leaf.z > 0) drawLeaf(leaf);
  }
  drawBreezes();
  if (game.area) drawGardenAir();
  if (game.lab && Math.floor(game.t * 2) % 2) {
    const toStreet = game.area;
    text(
      toStreet ? '← STREET' : 'GARDEN →',
      toStreet ? 22 : W - 22,
      128,
      '#ffffff',
      toStreet ? 'left' : 'right'
    );
  }
  if (game.fade > 0) rect(`rgba(11,10,20,${Math.min(1, game.fade / 0.3)})`, 0, 0, W, H);
  if (!ui.newUI) {
    for (const note of game.texts) {
      const x = Math.min(W - 34, Math.max(34, note.x));
      text(note.s, x, note.y, note.c || '#ffd27a', 'center');
    }
  }
  g.restore();
  if (!ui.newUI) drawClassicHUD(player);
  present();
}

/** The H-key overlay: shaded boxes showing where each wind move reaches. */
function drawHitZones(p) {
  const pull = BALANCE.pull;
  const gust = BALANCE.gust;
  rect(
    'rgba(150,150,255,.14)',
    p.face > 0 ? p.x : p.x - pull.range,
    p.y - pull.depth,
    pull.range,
    pull.depth * 2
  );
  const zoneEnds = [gust.range, Math.max(tuning.gustClose, tuning.gustMid), tuning.gustClose];
  for (const reach of zoneEnds) {
    rect(
      'rgba(62,230,193,.16)',
      p.face > 0 ? p.x : p.x - reach,
      p.y - gust.depth,
      reach,
      gust.depth * 2
    );
  }
  const lift = BALANCE.updraft.range;
  rect(
    'rgba(255,210,122,.3)',
    p.face > 0 ? p.x : p.x - lift,
    p.y - gust.depth,
    lift,
    gust.depth * 2
  );
}

/** Launch range: anything between you and this mark gets blown away. */
function drawLaunchRangeMarker(p) {
  const x = Math.round(p.x + p.face * tuning.gustClose);
  const y = Math.round(p.y);
  for (let i = 0; i < 4; i++) {
    rect('rgba(62,230,193,.75)', x + p.face * i, y - 4 + i, 2, 1);
    rect('rgba(62,230,193,.75)', x + p.face * i, y + 4 - i, 2, 1);
  }
}

function drawPlayer(p) {
  shadow(p.x, p.y, 0);
  const hop = p.dodge > 0 ? Math.sin((p.dodge / BALANCE.dodge.duration) * Math.PI) * 7 : 0;
  let image = ninja.stand;
  if (p.cast > 0) image = ninja.cast;
  else if (p.moving) image = ninja.walk[Math.floor(p.walk) % 4];
  const bob = !p.moving && p.cast <= 0 && Math.floor(game.t * 2.5) % 2 ? 1 : 0;
  if (p.hp <= 0) {
    g.save();
    g.translate(Math.round(p.x), Math.round(p.y - 5));
    g.rotate((-p.face * Math.PI) / 2);
    g.drawImage(ninja.stand, -8, -10);
    g.restore();
    return;
  }
  // Flicker while invulnerable.
  if (p.safe > 0 && Math.floor(game.t * 16) % 2) g.globalAlpha = 0.35;
  blit(image, p.x - (p.hurt > 0 ? p.face * 2 : 0), p.y + bob - hop, p.face);
  drawCloth(p.scarf, SCARF_COLORS);
  g.globalAlpha = 1;
}

function drawEnemy(e) {
  if (e.state === STATE.KO && Math.floor(game.t * 14) % 2) return;
  shadow(e.x, e.y, e.z, isBrute(e));
  const look = thugs[e.kind];
  if (e.state === STATE.DROP) {
    g.globalAlpha = Math.floor(game.t * 16) % 2 ? 0.35 : 0.8;
    blit(look.img, e.x, e.y - e.z, e.face);
    drawTails(e);
    g.globalAlpha = 1;
    return;
  }
  const image = e.flash > 0 ? look.flash : look.img;
  if (e.state === STATE.FLY) {
    blit(image, e.x, e.y - e.z, e.face, e.rot);
  } else if (e.state === STATE.DOWN || e.state === STATE.KO) {
    g.save();
    g.translate(Math.round(e.x), Math.round(e.y - (isBrute(e) ? 8 : 5)));
    g.rotate((-e.face * Math.PI) / 2);
    g.drawImage(image, -Math.floor(image.width / 2), -Math.floor(image.height / 2));
    g.restore();
  } else {
    drawStandingEnemy(e, look, image);
  }
  drawTails(e);
}

/** An enemy on its feet: body, the pose for its attack, and its health pips. */
function drawStandingEnemy(e, look, image) {
  const strideNow = e.walking && Math.floor(game.t * 7 + e.kind) % 2 && e.flash <= 0;
  const pose = strideNow ? look.step : image;
  let lean = 0;
  if (e.state === STATE.WINDUP) lean = -e.face * 2 + (Math.floor(game.t * 30) % 2);
  else if (e.state === STATE.PUNCH) lean = e.face * 3;
  blit(pose, e.x + lean, e.y - e.z + (e.state === STATE.GET_UP ? 4 : 0), e.face);

  if (isMonk(e)) drawMonkStaff(e, lean);
  else if (isBrute(e)) drawBruteFists(e, look, lean);
  else if (isArcher(e)) drawBow(e, lean);
  else drawThugFist(e, look, lean);

  const pips = e.maxHealth;
  for (let i = 0; i < pips; i++) {
    rect(
      i < e.hp ? '#ff5d6c' : '#2b293c',
      e.x - pips * 2 + i * 4,
      e.y - (isBrute(e) ? 29 : 24),
      3,
      2
    );
  }
}

function drawMonkStaff(e, lean) {
  const handX = e.x + lean + e.face * 9;
  const y = e.y - e.z;
  const bar = (x, barY, w, h) => {
    rect('#14121f', x - 1, barY - 1, w + 2, h + 2);
    rect('#a9713f', x, barY, w, h);
  };
  if (e.spin > 0) {
    // Spinning guard.
    for (let i = 0; i < 12; i++) {
      const angle = game.t * 30 + i * 0.52;
      rect(
        i % 2 ? '#ffd27a' : '#a9713f',
        handX + Math.cos(angle) * 10,
        y - 11 + Math.sin(angle) * 12,
        2,
        2
      );
    }
  } else if (e.state === STATE.PUNCH) {
    bar(Math.min(e.x, e.x + e.face * 28), y - 11, 28, 2);
  } else if (e.state === STATE.WINDUP) {
    bar(Math.min(e.x - e.face * 18, e.x + e.face * 6), y - 12, 24, 2);
    drawWarningMark(e, '#ffd23f', 38);
  } else if (e.state === STATE.RECOVER) {
    bar(Math.min(e.x, e.x + e.face * 20), y - 2, 20, 2);
    text('OPEN', e.x, e.y - 30, '#8dff7a', 'center');
  } else {
    // On guard: staff upright.
    bar(handX, y - 24, 2, 23);
  }
  if (e.state === STATE.DIVE) rect('rgba(255,93,63,.35)', e.tx - 18, e.ty - 4, 36, 8);
}

/** The "!" above an enemy's head that warns a strike is coming. */
function drawWarningMark(e, color, height) {
  rect('#14121f', e.x - 3, e.y - height, 6, 12);
  rect(color, e.x - 1, e.y - height + 2, 2, 5);
  rect(color, e.x - 1, e.y - height + 8, 2, 2);
}

function drawBruteFists(e, look, lean) {
  if (e.state === STATE.WINDUP) {
    // Both fists raised overhead.
    for (const offset of [-9, 9]) {
      rect('#14121f', e.x + lean + offset - 4, e.y - 31, 8, 8);
      rect(look.skin, e.x + lean + offset - 3, e.y - 30, 6, 6);
    }
    rect('#14121f', e.x - 3, e.y - 48, 6, 12);
    rect('#ff5d3f', e.x - 1, e.y - 46, 2, 5);
    rect('#ff5d3f', e.x - 1, e.y - 40, 2, 2);
    // The patch of street he is about to hit.
    rect('rgba(255,93,63,.28)', e.face > 0 ? e.x : e.x - 40, e.y - 6, 40, 12);
  }
  if (e.state === STATE.PUNCH) {
    for (let a = -1; a <= 1; a += 0.14) {
      rect('#ffffff', e.x + e.face * (38 - a * a * 14), e.y - 12 + a * 18, 3, 2);
    }
    const fistX = e.x + e.face * 24;
    const armX = Math.min(fistX, e.x + e.face * 8);
    rect('#14121f', armX, e.y - 12, 16, 6);
    rect(look.sleeve, armX, e.y - 11, 16, 4);
    rect('#14121f', fistX - 5, e.y - 14, 10, 10);
    rect(look.skin, fistX - 4, e.y - 13, 8, 8);
  }
}

function drawThugFist(e, look, lean) {
  if (e.state === STATE.WINDUP && isThug(e) && !e.press) {
    // Dotted line showing how far the lunge will carry.
    for (let d = 10; d < tuning.lunge + 16; d += 8) {
      const x = e.x + e.face * d;
      if (x > LEFT && x < RIGHT) {
        rect(
          Math.floor(game.t * 12) % 2 ? 'rgba(255,93,63,.85)' : 'rgba(255,93,63,.4)',
          x,
          e.y,
          4,
          2
        );
      }
    }
  }
  if (e.state === STATE.WINDUP) {
    // Fist cocked back, plus a warning.
    const fistX = e.x + lean - e.face * 9;
    rect('#14121f', fistX - 3, e.y - 13, 6, 6);
    rect(look.skin, fistX - 2, e.y - 12, 4, 4);
    drawWarningMark(e, '#ffd23f', 38);
  }
  if (e.state === STATE.PUNCH) {
    const near = e.x + lean + e.face * 4;
    const far = e.x + lean + e.face * 15;
    rect('#14121f', Math.min(near, far), e.y - 12, 11, 4);
    rect(look.sleeve, Math.min(near, far) + 1, e.y - 11, 9, 2);
    rect('#14121f', far - 3, e.y - 13, 6, 6);
    rect(look.skin, far - 2, e.y - 12, 4, 4);
  }
}
