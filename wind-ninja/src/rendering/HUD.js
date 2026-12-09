/**
 * Everything drawn on top of the scene: the classic pixel HUD, the painted UI,
 * and the step that scales the small scene up onto the visible canvas.
 *
 * Two UI styles exist and the player can switch between them (U key or the UI button):
 *   - classic: pixel HUD drawn into the small scene canvas
 *   - new:     painted panels drawn at full screen resolution over the scaled scene
 * The choice is saved in localStorage ('windui').
 */
import { game, isTestMode } from '../core/GameState.js';
import { input } from '../core/Input.js';
import { BALANCE, SCENE } from '../config/Balance.js';
import { TEST_FIGHTS } from '../config/Stages.js';
import { view, viewContext, low, rect, text } from './Canvas.js';

const vg = viewContext;
const { width: W, height: H } = SCENE;

/** localStorage key remembering which UI style was last chosen. */
export const UI_STORAGE_KEY = 'windui';

/** Which UI style is active. */
export const ui = { newUI: true };
try {
  ui.newUI = localStorage.getItem(UI_STORAGE_KEY) !== 'classic';
} catch (error) {
  // Storage unavailable: keep the default.
}

/** Painted ability icons, loaded from assets/ui/. */
const ART = {};
for (const name of ['push', 'pull', 'lift', 'dash']) {
  ART[name] = new Image();
  ART[name].src = 'assets/ui/' + name + '.png';
}
const UI_FONT = 'Georgia, "Times New Roman", serif';

/** Format seconds as m:ss. */
export const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
export function drawClassicHUD(p) {
  if (game.mode === 'fight') text('KO ' + game.kos, 8, 11, '#ffffff');
  else if (isTestMode()) text(TEST_FIGHTS[game.mode].name, 8, 11, '#ffffff');
  if (game.mode === 'fight') text('BEST CHAIN ' + game.bestChain, W - 8, 11, '#ffffff', 'right');
  else if (isTestMode()) text(clock(game.stats.time), W - 8, 11, '#ffffff', 'right');
  if (game.chain > 1) text(game.chain + ' HIT CHAIN', W / 2, 22, '#3ee6c1', 'center');
  text('GUST', 8, 21, '#9ff3e0');
  text('LIFT', 8, 31, '#ffd27a');
  rect('#14121f', 32, 26, 32, 5);
  rect('#ffd27a', 33, 27, Math.round(30 * (1 - Math.max(0, p.updraftCooldown) / 0.9)), 3);
  text('PULL', 8, 41, '#b9b6ff');
  rect('#14121f', 32, 36, 32, 5);
  rect('#b9b6ff', 33, 37, Math.round(30 * (1 - Math.max(0, p.pullCooldown) / 0.9)), 3);
  if (!game.lab) text('HP', 8, 51, '#ff8a94');
  for (let i = 0; i < BALANCE.player.maxHealth && !game.lab; i++)
    rect(i < p.hp ? '#ff5d6c' : '#2b293c', 33 + i * 5, 46, 4, 5);
  if (!game.lab) {
    text('DODGE', 8, 61, '#ffffff');
    rect('#14121f', 36, 56, 28, 5);
    rect('#ffffff', 37, 57, Math.round(26 * (1 - Math.max(0, p.dodgeCooldown) / 0.8)), 3);
  }
  if (isTestMode() && (game.done || p.hp <= 0)) drawResults();
  else if (p.hp <= 0) {
    rect('rgba(10,8,20,.65)', 0, 62, W, 44);
    text('YOU FELL', W / 2, 80, '#ff8a94', 'center');
    text(
      input.touchMode ? 'Tap RESET to try again' : 'Press R to try again',
      W / 2,
      95,
      '#ffffff',
      'center'
    );
  }
  rect('#14121f', 32, 16, 32, 5);
  rect('#3ee6c1', 33, 17, Math.round(30 * (1 - Math.max(0, p.cool) / 0.45)), 3);
}
function drawResults() {
  const d = game.stats.defeats,
    sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  rect('rgba(10,8,20,.78)', 0, 40, W, 96);
  text(
    game.done && game.player.hp > 0 ? 'CLEARED IN ' + clock(game.stats.time) : 'YOU FELL',
    W / 2,
    54,
    game.done && game.player.hp > 0 ? '#8dff7a' : '#ff8a94',
    'center'
  );
  const kills =
    Object.entries(d)
      .map(([k, v]) => k.toUpperCase() + ' ' + v)
      .join('  ') || 'NONE';
  text('DEFEATS BY: ' + kills, W / 2, 70, '#ffffff', 'center');
  text(
    'WALL ' +
      game.stats.wallHits +
      '   SPIKE ' +
      game.stats.spikeHits +
      '   BLAST ' +
      game.stats.explosions +
      '   CHAIN ' +
      game.stats.chains,
    W / 2,
    83,
    '#ffd27a',
    'center'
  );
  text(
    'DAMAGE DEALT ' + game.stats.dealt + '   TAKEN ' + sum(game.stats.taken),
    W / 2,
    96,
    '#9ff3e0',
    'center'
  );
  text(
    'GUST ' +
      game.stats.uses.gust +
      '  LIFT ' +
      game.stats.uses.lift +
      '  PULL ' +
      game.stats.uses.pull +
      '  DODGE ' +
      game.stats.uses.dodge,
    W / 2,
    109,
    '#b9b6ff',
    'center'
  );
  text(
    input.touchMode ? 'Tap RESET to retry' : 'Press R to retry',
    W / 2,
    127,
    '#ffffff',
    'center'
  );
}
export function present() {
  // the scene is 320x180; the new UI is drawn on top at screen resolution
  const w = ui.newUI
    ? Math.max(320, Math.round((view.clientWidth || W) * Math.min(2, window.devicePixelRatio || 1)))
    : W;
  const h = Math.round((w * H) / W);
  if (view.width !== w || view.height !== h) {
    view.width = w;
    view.height = h;
  }
  vg.imageSmoothingEnabled = false;
  vg.drawImage(low, 0, 0, w, h);
  if (!ui.newUI) return;
  vg.save();
  vg.imageSmoothingEnabled = true;
  vg.imageSmoothingQuality = 'high';
  vg.scale(w / W, h / H);
  drawPaintedUI();
  vg.restore();
}
function ink(s, x, y, size, color, o = {}) {
  vg.font = (o.italic ? 'italic ' : '') + 'bold ' + size + 'px ' + UI_FONT;
  vg.textAlign = o.align || 'left';
  vg.textBaseline = 'middle';
  vg.lineJoin = 'round';
  vg.lineWidth = Math.max(1, size * 0.28);
  vg.strokeStyle = o.edge || '#0b0a14';
  vg.strokeText(s, x, y);
  vg.fillStyle = color;
  vg.fillText(s, x, y);
}
function cut(x, y, w, h, c) {
  // box with clipped corners
  vg.beginPath();
  vg.moveTo(x + c, y);
  vg.lineTo(x + w - c, y);
  vg.lineTo(x + w, y + c);
  vg.lineTo(x + w, y + h - c);
  vg.lineTo(x + w - c, y + h);
  vg.lineTo(x + c, y + h);
  vg.lineTo(x, y + h - c);
  vg.lineTo(x, y + c);
  vg.closePath();
}
function frame(x, y, w, h) {
  cut(x, y, w, h, 3);
  const f = vg.createLinearGradient(0, y, 0, y + h);
  f.addColorStop(0, 'rgba(24,38,52,.93)');
  f.addColorStop(1, 'rgba(16,24,34,.93)');
  vg.fillStyle = f;
  vg.fill();
  vg.strokeStyle = '#c99a4a';
  vg.lineWidth = 0.9;
  vg.stroke();
  cut(x + 1.8, y + 1.8, w - 3.6, h - 3.6, 2);
  vg.strokeStyle = 'rgba(240,210,140,.35)';
  vg.lineWidth = 0.4;
  vg.stroke();
}
function healthBar(x, y, w, h, k, label) {
  const shape = (ww) => {
    vg.beginPath();
    vg.moveTo(x, y);
    vg.lineTo(x + ww - h / 2, y);
    vg.lineTo(x + ww, y + h / 2);
    vg.lineTo(x + ww - h / 2, y + h);
    vg.lineTo(x, y + h);
    vg.closePath();
  };
  shape(w);
  vg.fillStyle = '#17141f';
  vg.fill();
  if (k > 0) {
    vg.save();
    shape(w);
    vg.clip();
    const f = vg.createLinearGradient(0, y, 0, y + h);
    f.addColorStop(0, '#f0474f');
    f.addColorStop(0.55, '#c51f2f');
    f.addColorStop(1, '#7e0f1d');
    vg.fillStyle = f;
    vg.fillRect(x, y, w * k, h);
    vg.restore();
  }
  shape(w);
  vg.strokeStyle = '#d6a857';
  vg.lineWidth = 1;
  vg.stroke();
  ink(label, x + w - 9, y + h / 2 + 0.3, 6.5, '#ffffff', { align: 'right' });
}
function ability(img, x, y, s, left, max, key, off) {
  if (!img.complete) return;
  const k = Math.max(0, left) / max,
    pressed = left > max - 0.16;
  vg.save();
  if (off) vg.filter = 'grayscale(1) brightness(.55)';
  else if (k > 0 && !pressed) vg.filter = 'grayscale(.85) brightness(.6)';
  else if (pressed) vg.filter = 'brightness(1.5)';
  vg.drawImage(img, x, y, s, s);
  vg.restore();
  if (k > 0 && !off) {
    const cx = x + s / 2,
      cy = y + s / 2,
      a = -Math.PI / 2;
    vg.save();
    cut(x + 1, y + 1, s - 2, s - 2, 3);
    vg.clip();
    vg.fillStyle = 'rgba(6,10,18,.55)';
    vg.beginPath();
    vg.moveTo(cx, cy);
    vg.arc(cx, cy, s, a + (1 - k) * 6.2832, a + 6.2832);
    vg.fill();
    vg.strokeStyle = '#bff8ec';
    vg.lineWidth = 0.8;
    vg.beginPath();
    vg.arc(cx, cy, s * 0.34, a, a + (1 - k) * 6.2832);
    vg.stroke();
    vg.restore();
  }
  if (!input.touchMode) ink(key, x + s / 2, y + s + 3.5, 5, '#e8dcc0', { align: 'center' });
}
function floating() {
  for (const q of game.texts) {
    const x = Math.min(W - 34, Math.max(34, q.x)),
      y = q.y;
    if (/^-\d/.test(q.s)) {
      const n = +q.s.slice(1),
        mine = q.c === '#ff8a94';
      ink(
        n + (n >= 4 ? '!' : ''),
        x,
        y,
        n >= 3 ? 12 : 10,
        mine ? '#ff6b6b' : n >= 4 ? '#ff7a2f' : n >= 2 ? '#ffc23d' : '#f2f2f2',
        { align: 'center', italic: n >= 4 }
      );
    } else {
      const blue = ['BRACED', 'BLOCKED', 'HEAVY', 'RETURNED', 'COUNTER'].includes(q.s);
      ink(q.s, x, y, 7.5, blue ? '#eaffff' : q.c && q.c !== '#ffffff' ? q.c : '#ffd45e', {
        align: 'center',
        italic: true,
        edge: blue ? '#0f6f9a' : '#1b0f08',
      });
    }
  }
}
function drawPaintedUI() {
  const p = game.player;
  floating();
  vg.save();
  if (input.touchMode && innerWidth > innerHeight) vg.translate(0, 13); // keep clear of the buttons along the top
  // health and abilities
  if (!game.lab) {
    healthBar(
      5,
      6,
      88,
      9,
      p.hp / BALANCE.player.maxHealth,
      p.hp + ' / ' + BALANCE.player.maxHealth
    );
  }
  const list = [
    ['push', p.cool, 0.45, 'J'],
    ['lift', p.updraftCooldown, 0.9, 'K'],
    ['pull', p.pullCooldown, 0.9, 'L'],
  ];
  if (!game.lab) list.push(['dash', p.dodgeCooldown, 0.8, 'Shift']);
  list.forEach(([n, left, max, key], i) =>
    ability(ART[n], 5 + i * 21, game.lab ? 6 : 19, 18, left, max, key, p.hp <= 0)
  );
  // name and clock, or the fight score
  if (game.mode === 'fight') {
    frame(W - 88, 4, 84, 22);
    ink('KO  ' + game.kos, W - 82, 11, 7, '#f6ead0');
    ink('Best chain  ' + game.bestChain, W - 82, 20, 6.5, '#e8c77a');
  } else if (isTestMode()) {
    frame(W - 92, 4, 88, 22);
    ink(TEST_FIGHTS[game.mode].name, W - 48, 11, 6.5, '#f6ead0', { align: 'center' });
    ink(clock(game.stats.time), W - 48, 20, 7.5, '#7fe9ff', { align: 'center' });
  }
  if (game.chain > 1) {
    const hot = game.chain >= 12,
      c = hot ? '#ff8a2a' : '#ffcc3d',
      y = 36;
    ink(game.chain, W - 52, y, game.chain >= 8 ? 17 : 15, c, {
      align: 'right',
      italic: true,
      edge: '#2a1405',
    });
    ink('Hit Combo', W - 50, y + 2, 7.5, c, { italic: true, edge: '#2a1405' });
    vg.fillStyle = c;
    vg.beginPath();
    vg.moveTo(W - 72, y + 11);
    vg.lineTo(W - 8, y + 7);
    vg.lineTo(W - 40, y + 11);
    vg.fill();
  }
  vg.restore();
  if (isTestMode() && (game.done || p.hp <= 0)) paintedResults();
  else if (p.hp <= 0) {
    frame(70, 68, 180, 42);
    ink('You fell', W / 2, 82, 13, '#ff8a8a', { align: 'center' });
    ink(
      input.touchMode ? 'Tap RESET to try again' : 'Press R to try again',
      W / 2,
      99,
      7,
      '#f6ead0',
      { align: 'center' }
    );
  }
}
function paintedResults() {
  const won = game.done && game.player.hp > 0,
    sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const kills =
    Object.entries(game.stats.defeats)
      .map(([k, v]) => k + ' ' + v)
      .join(',  ') || 'none';
  frame(34, 44, W - 68, 100);
  ink(
    won ? 'Cleared in ' + clock(game.stats.time) : 'You fell',
    W / 2,
    57,
    12,
    won ? '#ffd45e' : '#ff8a8a',
    { align: 'center' }
  );
  [
    ['Defeats by: ' + kills, '#f6ead0'],
    [
      'Wall ' +
        game.stats.wallHits +
        '    Spike ' +
        game.stats.spikeHits +
        '    Blast ' +
        game.stats.explosions +
        '    Chain ' +
        game.stats.chains,
      '#e8c77a',
    ],
    ['Damage dealt ' + game.stats.dealt + '    taken ' + sum(game.stats.taken), '#7fe9ff'],
    [
      'Gust ' +
        game.stats.uses.gust +
        '    Lift ' +
        game.stats.uses.lift +
        '    Pull ' +
        game.stats.uses.pull +
        '    Dodge ' +
        game.stats.uses.dodge,
      '#cfc9ff',
    ],
  ].forEach(([s, c], i) => ink(s, W / 2, 74 + i * 13, 6.5, c, { align: 'center' }));
  ink(input.touchMode ? 'Tap RESET to retry' : 'Press R to retry', W / 2, 134, 7, '#ffffff', {
    align: 'center',
  });
}
export function setUI(on) {
  ui.newUI = on;
  try {
    localStorage.setItem('windui', on ? 'new' : 'classic');
  } catch (err) {}
  document.body.classList.toggle('newui', on);
  document.getElementById('uiBtn').textContent = on ? 'UI: NEW' : 'UI: OLD';
}
