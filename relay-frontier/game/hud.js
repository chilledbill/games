// Gameplay HUD: HTML/CSS overlay driven by placeholder data. Nothing here
// changes game state; main.js feeds it values each frame.

import { GLYPHS } from '../gameplay/input.js';

const $ = id => document.getElementById(id);

// Placeholder chip loadout (original names and icons).
export const CHIPS = [
  { id: 'cannon', name: 'PULSE CANNON', bind: 'chip1', uses: 3, icon: '<path d="M2 9h8v-2h3v6h-3v-2H2z M13 9h2v2h-2z" fill="currentColor"/>' },
  { id: 'blade', name: 'EDGE BLADE', bind: 'chip2', uses: 2, icon: '<path d="M3 14 13 4l1 1-10 10zM11 2l3 3" stroke="currentColor" stroke-width="1.6" fill="none"/>' },
  { id: 'barrier', name: 'BARRIER', bind: 'chip3', cooldown: 4, icon: '<path d="M8 1.5 14 5v6l-6 3.5L2 11V5z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 5v6" stroke="currentColor" stroke-width="1.5"/>' },
  { id: 'patch', name: 'PATCH', bind: 'chip4', uses: 1, icon: '<path d="M6 2h4v4h4v4h-4v4H6v-4H2V6h4z" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
];

const EFFECT_SAMPLES = [{ icon: '⛨', good: true, title: 'Shielded' }, { icon: '≋', title: 'Slowed' }];

export function createHud() {
  const hud = $('hud'), world = $('world-ui');
  let style = 'keyboard', selected = 0, combat = false, gaugeT = 0;
  const cooldowns = CHIPS.map(() => 0);

  const list = $('chip-list');
  const chipEls = CHIPS.map((c, i) => {
    const li = document.createElement('li');
    li.className = 'chip';
    li.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${c.icon}</svg>` +
      `<kbd class="glyph" data-glyph="${c.bind}"></kbd>` +
      (c.uses ? `<span class="uses">×${c.uses}</span>` : '') +
      `<span class="cool"></span><span class="label">${c.name}</span>`;
    li.title = c.name;
    list.append(li);
    return li;
  });

  function setGlyphs(s) {
    style = s;
    const map = GLYPHS[s] || GLYPHS.keyboard;
    document.querySelectorAll('[data-glyph]').forEach(el => { el.textContent = map[el.dataset.glyph] ?? ''; });
    $('menu-glyph').textContent = s === 'keyboard' ? 'Esc' : (s === 'playstation' ? 'OPT' : '☰');
    document.querySelectorAll('.glyph').forEach(el => el.classList.toggle('round', s !== 'keyboard' && el.textContent.length === 1));
  }

  function select(i) {
    selected = (i + CHIPS.length) % CHIPS.length;
    chipEls.forEach((el, k) => el.classList.toggle('sel', k === selected));
  }
  select(0);

  // Pressing a chip button: placeholder feedback only (select + flash + a
  // short cooldown sweep). No combat effect yet.
  function useChip(i) {
    select(i);
    const el = chipEls[i];
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 140);
    cooldowns[i] = CHIPS[i].cooldown || 1.2;
  }

  function setHp(hp, max) {
    $('hp').textContent = hp; $('hp-max').textContent = max;
    $('hp-fill').style.transform = `scaleX(${hp / max})`;
    $('hp-lag').style.transform = `scaleX(${hp / max})`;
  }

  function setEffects(on) {
    document.querySelectorAll('#effects li').forEach((li, i) => {
      const e = on && EFFECT_SAMPLES[i];
      li.className = e ? 'on' + (e.good ? ' good' : '') : '';
      li.textContent = e ? e.icon : '';
      li.title = e ? e.title : '';
    });
  }

  function setCombat(on) {
    if (on === combat) return;
    combat = on;
    hud.classList.toggle('combat', on);
    if (on) gaugeT = 0;
  }

  function setBoss(on, frac = 1) {
    $('boss').hidden = !on;
    $('boss-fill').style.transform = `scaleX(${frac})`;
  }

  // Per-frame update for timers (gauge fill, cooldown sweeps).
  function tick(dt) {
    if (combat) gaugeT = Math.min(1, gaugeT + dt / 8);
    $('gauge-fill').style.transform = `scaleX(${gaugeT})`;
    $('gauge-ready').classList.toggle('on', gaugeT >= 1);
    cooldowns.forEach((c, i) => {
      if (c <= 0) return;
      cooldowns[i] = Math.max(0, c - dt);
      const total = CHIPS[i].cooldown || 1.2;
      chipEls[i].querySelector('.cool').style.setProperty('--p', (cooldowns[i] / total * 100) + '%');
    });
  }

  // World-anchored widgets, keyed by id; project(x, y, z) → {x, y, visible} in CSS px.
  const anchored = new Map();
  function anchor(id, make) {
    if (!anchored.has(id)) { const el = make(); world.append(el); anchored.set(id, el); }
    return anchored.get(id);
  }
  function place(el, p) {
    el.hidden = !p.visible;
    if (p.visible) el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
  }
  function enemyBar(id, p, hp, max, show) {
    const el = anchor('e-' + id, () => {
      const d = document.createElement('div');
      d.className = 'ebar';
      d.innerHTML = '<small></small><i></i>';
      return d;
    });
    if (!show) { el.hidden = true; return; }
    el.querySelector('small').textContent = `${hp}`;
    el.querySelector('i').style.transform = `scaleX(${hp / max})`;
    place(el, p);
  }
  function prompt(id, p, text, show) {
    const el = anchor('p-' + id, () => {
      const d = document.createElement('div');
      d.className = 'prompt';
      d.innerHTML = '<kbd class="glyph" data-glyph="confirm"></kbd><span></span>';
      return d;
    });
    if (!show) { el.hidden = true; return; }
    el.querySelector('.glyph').textContent = (GLYPHS[style] || GLYPHS.keyboard).confirm;
    el.querySelector('span').textContent = text;
    place(el, p);
  }
  function clearWorld() { anchored.forEach(el => el.remove()); anchored.clear(); }

  let toastTimer = 0;
  function toast(text) {
    const el = $('toast');
    el.textContent = text; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
  }

  function hint(html, fade = 0) {
    const el = $('hint');
    el.innerHTML = html;
    el.classList.remove('gone');
    if (fade) setTimeout(() => el.classList.add('gone'), fade);
  }

  return {
    setGlyphs, select, useChip, setHp, setEffects, setCombat, setBoss, tick, enemyBar, prompt, clearWorld, toast, hint,
    get selected() { return selected; }, get combat() { return combat; }, get style() { return style; },
  };
}
