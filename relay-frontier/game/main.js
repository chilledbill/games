// Relay Frontier gameplay screen: full-viewport isometric view, controller
// input, HUD overlay, pause menu and developer panel.
//
// Environment: ../environment-sandbox/ (layouts, collision, GLB kit)
// Movement:    ../gameplay/controller.js
// Sprites:     ../gameplay/actors.js

import { THREE as T, OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, OutputPass } from '../tools/asset-viewer/vendor/engine.js';
import { arenas } from '../environment-sandbox/arenas.js';
import { compileArena } from '../environment-sandbox/layout.js';
import { loadKit, buildEnvironment } from '../environment-sandbox/environment.js';
import { createSpawnMarkers, createCollisionOverlay, disposeTree, scaleLabels } from '../environment-sandbox/debug-layers.js';
import { createController } from '../gameplay/controller.js';
import { createPlayerActor, createDroneActor } from '../gameplay/actors.js';
import { createInput, GLYPHS } from '../gameplay/input.js';
import { createHud } from './hud.js';

const $ = id => document.getElementById(id);
const coarse = matchMedia('(pointer: coarse)').matches;
const SYNC_GPU = new URLSearchParams(location.search).has('sync');
if (coarse) document.body.classList.add('touch');

// Camera: fixed yaw 45°, tilt 35°, orthographic. Zoom presets are metres of
// world visible along the screen's short side.
const YAW = Math.PI / 4, PITCH = 35 * Math.PI / 180;
export const ZOOM = { close: 8, medium: 11, far: 15 };
const ENGAGE_IN = 9, ENGAGE_OUT = 11, INTERACT_RANGE = 1.7;

// ── Renderer and scene ─────────────────────────────────────────────
const canvas = $('scene');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // static world: shadows redraw only on rebuild
renderer.info.autoReset = false;

const scene = new T.Scene();
scene.background = new T.Color(0x070b12);
const camera = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
const freeCam = new T.PerspectiveCamera(40, 1, 0.1, 300);
const orbit = new OrbitControls(freeCam, canvas);
orbit.enabled = false;
orbit.maxPolarAngle = Math.PI * 0.49;
const view = () => (state.camMode === 'orbit' ? freeCam : camera);

// Restrained lighting: cool fill, warm key from screen upper-left.
scene.add(new T.HemisphereLight(0xcfdcff, 0x1c2540, 1.15));
const sun = new T.DirectionalLight(0xfff1e0, 2.3);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const rim = new T.DirectionalLight(0x7fa6ff, 0.7);
rim.position.set(6, 4, -8);
scene.add(rim);
const abyss = new T.GridHelper(160, 80, 0x163a52, 0x0f1c2c);
abyss.position.y = -7;
abyss.material.transparent = true; abyss.material.opacity = 0.5;
scene.add(abyss);

const composer = new EffectComposer(renderer, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: coarse ? 0 : 4 }));
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.22, 0.2, 0.88);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ── State ──────────────────────────────────────────────────────────
const state = {
  kit: null, env: null, index: 0, ctl: null, drones: [], nodes: [], markers: null, overlay: null,
  camMode: 'follow', zoom: 'medium', paused: false, devOpen: false, engaged: new Set(),
  fps: 0, frameMs: 0, hp: 180, maxHp: 200,
};
const player = createPlayerActor();
scene.add(player.root, player.shadow);
const followAt = new T.Vector3(), followVel = new T.Vector3();
const input = createInput();
const hud = createHud();
const dev = {
  collision: $('d-collision'), markers: $('d-markers'), glow: $('d-glow'), fade: $('d-fade'),
  combat: $('d-combat'), boss: $('d-boss'), effects: $('d-effects'),
};
dev.glow.checked = !coarse;

// ── Layout helpers ─────────────────────────────────────────────────
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  freeCam.aspect = w / h; freeCam.updateProjectionMatrix();
  $('rotate').hidden = !(coarse && h > w) || rotateDismissed;
  updateCamera(0, true);
}
let rotateDismissed = false;
$('rotate').addEventListener('click', () => { rotateDismissed = true; $('rotate').hidden = true; });

function placeSun(bounds) {
  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  sun.position.set(-span * 0.8, span * 1.1, -span * 0.15);
  const cam = sun.shadow.camera, r = span * 0.85;
  Object.assign(cam, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: span * 4 });
  cam.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}

// ── Camera ─────────────────────────────────────────────────────────
function aimIso(target, metresShort) {
  const dist = 60;
  camera.position.set(
    target.x + Math.sin(YAW) * Math.cos(PITCH) * dist,
    target.y + Math.sin(PITCH) * dist,
    target.z + Math.cos(YAW) * Math.cos(PITCH) * dist);
  camera.lookAt(target);
  const w = innerWidth, h = innerHeight, k = Math.min(w, h) / metresShort;
  Object.assign(camera, { left: -w / 2 / k, right: w / 2 / k, top: h / 2 / k, bottom: -h / 2 / k });
  camera.updateProjectionMatrix();
  return k;
}

function updateCamera(dt, snap) {
  if (!state.env) return;
  const s = state.ctl.state;
  if (state.camMode === 'follow') {
    // Smooth follow with a little look-ahead in the walking direction so
    // more of the space you are heading into stays on screen.
    const ahead = new T.Vector3(s.x + s.vx * 0.22, s.y + 0.7, s.z + s.vz * 0.22);
    if (snap) { followAt.copy(ahead); followVel.set(0, 0, 0); }
    else followAt.lerp(ahead, 1 - Math.exp(-dt * 6));
    const k = aimIso(followAt, ZOOM[state.zoom]);
    scaleLabels(state.markers, k, 13);
  } else if (state.camMode === 'overview') {
    const b = state.env.arena.bounds;
    const span = Math.hypot(b.maxX - b.minX, b.maxZ - b.minZ);
    const k = aimIso(new T.Vector3((b.minX + b.maxX) / 2, 0.6, (b.minZ + b.maxZ) / 2), span * (innerWidth > innerHeight ? 0.62 : 0.95));
    scaleLabels(state.markers, k, 13);
  }
}

function setCamMode(mode) {
  const prev = state.camMode;
  state.camMode = mode;
  orbit.enabled = mode === 'orbit';
  if (mode === 'orbit' && prev !== 'orbit') {
    const s = state.ctl.state, dist = 16 / Math.min(1, freeCam.aspect * 1.2);
    orbit.target.set(s.x, s.y + 0.7, s.z);
    freeCam.position.set(s.x + Math.sin(YAW) * Math.cos(0.62) * dist, s.y + 0.7 + Math.sin(0.62) * dist, s.z + Math.cos(YAW) * Math.cos(0.62) * dist);
    orbit.update();
    scaleLabels(state.markers, Infinity);
  }
  document.querySelectorAll('[data-cam]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cam === mode));
  updateCamera(0, true);
}
function setZoom(z) {
  state.zoom = z;
  document.querySelectorAll('[data-zoom]').forEach(b => b.setAttribute('aria-pressed', b.dataset.zoom === z));
  try { localStorage.setItem('rf-zoom', z); } catch {}
}
function cameraYaw() {
  return state.camMode === 'orbit' ? Math.atan2(freeCam.position.x - orbit.target.x, freeCam.position.z - orbit.target.z) : YAW;
}

// Fade tall geometry between the camera and the player.
const _dir = new T.Vector3();
function updateOccluders() {
  if (!dev.fade.checked || state.camMode === 'overview') { state.env.setFaded(new Set()); return; }
  const s = state.ctl.state;
  view().getWorldDirection(_dir).negate(); // toward the camera
  const set = new Set();
  const samples = [0.25, 0.8, 1.35].map(h => [s.x, s.y + h, s.z]);
  const reach = 40;
  for (const box of state.env.collision.boxes) {
    if (box.max[1] <= s.y + 0.4) continue;                  // not taller than the player's knees
    for (const a of samples) {
      let t0 = 0, t1 = reach, hit = true;
      for (let k = 0; k < 3 && hit; k++) {
        const d = _dir.getComponent(k);
        if (Math.abs(d) < 1e-6) { if (a[k] < box.min[k] || a[k] > box.max[k]) hit = false; continue; }
        let u = (box.min[k] - a[k]) / d, v = (box.max[k] - a[k]) / d;
        if (u > v) [u, v] = [v, u];
        t0 = Math.max(t0, u); t1 = Math.min(t1, v);
        if (t0 > t1) hit = false;
      }
      if (hit && t1 > 0.05) { set.add(box.source); break; }
    }
  }
  state.env.setFaded(set);
}

// ── Arena loading ──────────────────────────────────────────────────
function nodeMarker() {
  // Placeholder interactable: a small hovering relay crystal over a ring.
  const g = new T.Group();
  const crystal = new T.Mesh(new T.OctahedronGeometry(0.22), new T.MeshStandardMaterial({ color: 0x9ff8ff, emissive: 0x29d8ea, emissiveIntensity: 1.2, roughness: 0.3 }));
  crystal.scale.y = 1.6; crystal.position.y = 1.0;
  const ring = new T.Mesh(new T.RingGeometry(0.42, 0.5, 6), new T.MeshBasicMaterial({ color: 0xffb53f, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02;
  g.add(crystal, ring);
  g.userData.crystal = crystal;
  return g;
}

function loadArena(index) {
  index = (index + arenas.length) % arenas.length;
  const compiled = compileArena(arenas[index]);
  if (state.env) {
    state.env.dispose();
    [state.markers, state.overlay, ...state.nodes.map(n => n.obj)].forEach(o => { disposeTree(o); o.removeFromParent(); });
    state.drones.forEach(d => { disposeTree(d.root); d.root.removeFromParent(); d.shadow.removeFromParent(); });
    hud.clearWorld();
  }
  const env = buildEnvironment(state.kit, compiled);
  Object.assign(state, { env, index });
  scene.add(env.root);
  state.markers = createSpawnMarkers(env.spawns);
  state.overlay = createCollisionOverlay(env.collision);
  state.markers.visible = dev.markers.checked;
  state.overlay.visible = dev.collision.checked;
  scene.add(state.markers, state.overlay);
  state.ctl = createController(env.collision, env.spawns.player);
  state.drones = env.spawns.enemies.map((e, i) => {
    const d = createDroneActor(e, { hp: [60, 80, 120][i % 3] });
    scene.add(d.root, d.shadow);
    return d;
  });
  state.nodes = compiled.interactables.map((it, i) => {
    const g = env.collision.groundAt(it.x, it.z);
    const obj = nodeMarker();
    obj.position.set(it.x, g ? g.y : 0, it.z);
    scene.add(obj);
    return { ...it, y: g ? g.y : 0, obj, id: 'n' + i };
  });
  state.engaged.clear();
  placeSun(compiled.bounds);
  document.querySelectorAll('[data-arena]').forEach(b => b.setAttribute('aria-pressed', b.dataset.arena === compiled.id));
  if (location.hash.slice(1) !== compiled.id) history.replaceState(null, '', '#' + compiled.id);
  if (state.camMode === 'orbit') { state.camMode = 'follow'; setCamMode('orbit'); }
  updateCamera(0, true);
}

// ── Menus ──────────────────────────────────────────────────────────
const pause = $('pause'), devPanel = $('dev');
let focusIndex = 0, focusLayer = null;
function navItems(layer) { return [...layer.querySelectorAll('[data-nav]')].filter(el => el.offsetParent !== null); }
function setFocus(layer, i) {
  document.querySelectorAll('.focus').forEach(el => el.classList.remove('focus'));
  focusLayer = layer;
  if (!layer) return;
  const items = navItems(layer);
  focusIndex = (i + items.length) % items.length;
  items[focusIndex]?.classList.add('focus');
  items[focusIndex]?.scrollIntoView?.({ block: 'nearest' });
}
function activate(el) {
  if (!el) return;
  const box = el.querySelector?.('input[type=checkbox]');
  if (box) { box.checked = !box.checked; box.dispatchEvent(new Event('change')); } else el.click();
}
function openPause(on) {
  state.paused = on;
  pause.hidden = !on;
  $('controls-card').hidden = true;
  setFocus(on ? pause : (state.devOpen && input.device === 'gamepad' ? devPanel : null), 0);
}
function openDev(on) {
  state.devOpen = on;
  devPanel.hidden = !on;
  if (on) openPause(false);
  setFocus(on && input.device === 'gamepad' ? devPanel : null, 0);
}
function toggleFullscreen() {
  const el = document.documentElement;
  if (document.fullscreenElement) document.exitFullscreen?.();
  else (el.requestFullscreen?.({ navigationUI: 'hide' }) || Promise.reject())
    .then(() => screen.orientation?.lock?.('landscape').catch(() => {}))
    .catch(() => hud.toast('Fullscreen is not available in this browser'));
}
function fsLabel() {
  const ok = !!document.documentElement.requestFullscreen;
  $('fs-btn').textContent = !ok ? 'Fullscreen (not supported here)' : document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
}
function showControls() {
  const g = GLYPHS[input.style] || GLYPHS.keyboard, kb = input.style === 'keyboard';
  const rows = [
    [kb ? 'WASD' : 'L-stick', 'Move'], [g.confirm, 'Jump / interact'],
    [`${g.chip1} ${g.chip2} ${g.chip3} ${g.chip4}`, 'Battle chips (placeholder)'], [`${g.prev} ${g.next}`, 'Select chip'],
    [kb ? 'Esc' : (input.style === 'playstation' ? 'Options' : 'Start'), 'Menu'], [kb ? '`' : 'Back / Select', 'Developer panel'],
  ];
  const card = $('controls-card');
  card.innerHTML = rows.map(([k, v]) => `<span>${k.split(' ').map(x => `<kbd class="glyph">${x}</kbd>`).join(' ')}</span><span>${v}</span>`).join('');
  card.hidden = !card.hidden;
}
pause.addEventListener('click', e => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (e.target === pause || act === 'resume') openPause(false);
  else if (act === 'fullscreen') toggleFullscreen();
  else if (act === 'controls') showControls();
  else if (act === 'dev') openDev(true);
});
devPanel.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.act === 'close-dev') openDev(false);
  else if (b.dataset.act === 'respawn') state.ctl.respawn();
  else if (b.dataset.cam) setCamMode(b.dataset.cam);
  else if (b.dataset.zoom) setZoom(b.dataset.zoom);
  else if (b.dataset.arena) loadArena(arenas.findIndex(a => a.id === b.dataset.arena));
});
$('menu-btn').addEventListener('click', () => openPause(!state.paused));
dev.collision.onchange = () => { state.overlay.visible = dev.collision.checked; };
dev.markers.onchange = () => { state.markers.visible = dev.markers.checked; };
dev.effects.onchange = () => hud.setEffects(dev.effects.checked);
document.addEventListener('fullscreenchange', () => { fsLabel(); setTimeout(resize, 50); });
// Block browser gestures that fight gameplay.
for (const ev of ['gesturestart', 'gesturechange', 'contextmenu', 'selectstart', 'dblclick'])
  document.addEventListener(ev, e => { if (!e.target.closest?.('.dev')) e.preventDefault(); }, { passive: false });
document.addEventListener('touchmove', e => { if (!e.target.closest?.('.dev')) e.preventDefault(); }, { passive: false });

function refreshHint() {
  const g = GLYPHS[input.style];
  if (input.device === 'gamepad') hud.hint(`<kbd class="glyph">L</kbd> Move <kbd class="glyph">${g.confirm}</kbd> Jump <kbd class="glyph">${g.chip1}</kbd><kbd class="glyph">${g.chip2}</kbd><kbd class="glyph">${g.chip3}</kbd><kbd class="glyph">${g.chip4}</kbd> Chips`, 6000);
  else if (coarse) hud.hint('Connect a controller to play');
  else hud.hint('<kbd class="glyph">WASD</kbd> Move <kbd class="glyph">Space</kbd> Jump <kbd class="glyph">J</kbd><kbd class="glyph">K</kbd><kbd class="glyph">L</kbd><kbd class="glyph">I</kbd> Chips <kbd class="glyph">Esc</kbd> Menu · Controller supported', 9000);
}
input.onDeviceChange(() => { hud.setGlyphs(input.style); refreshHint(); });

// ── Frame loop ─────────────────────────────────────────────────────
const _v = new T.Vector3();
function project(x, y, z) {
  _v.set(x, y, z).project(view());
  return { x: (_v.x + 1) / 2 * innerWidth, y: (1 - _v.y) / 2 * innerHeight, visible: _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1 };
}

let last = performance.now(), statAt = 0, frames = 0, occAt = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const t0 = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.env) return;
  const io = input.poll();

  // Menu / panel navigation.
  if (io.pressed.has('menu') && !(state.paused && io.pressed.has('back'))) openPause(!state.paused);
  else if (state.paused && io.pressed.has('back')) openPause(false);
  if (io.pressed.has('dev')) openDev(!state.devOpen);
  const navLayer = state.paused ? pause : (state.devOpen && io.device === 'gamepad' ? devPanel : null);
  if (navLayer && focusLayer !== navLayer) setFocus(navLayer, 0);
  if (navLayer) {
    const up = state.paused ? io.pressed.has('up') : io.pressed.has('dpadUp');
    const down = state.paused ? io.pressed.has('down') : io.pressed.has('dpadDown');
    if (up) setFocus(navLayer, focusIndex - 1);
    if (down) setFocus(navLayer, focusIndex + 1);
    if (io.pressed.has('confirm')) activate(navItems(navLayer)[focusIndex]);
    if (!state.paused && io.pressed.has('back')) openDev(false);
  }

  const s = state.ctl.state;
  if (!state.paused) {
    const devPad = state.devOpen && io.device === 'gamepad';
    const mv = devPad ? io.stick : io.move;
    const yaw = cameraYaw();
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);

    // Interaction prompt takes the confirm button when in range.
    const near = state.nodes.find(n => Math.hypot(n.x - s.x, n.z - s.z) < INTERACT_RANGE && Math.abs(n.y - s.y) < 1);
    const confirmHeld = !devPad && io.held.has('confirm');
    if (near && !devPad && (io.pressed.has('confirm') || io.pressed.has('interact'))) hud.toast(`${near.label} · placeholder interaction`);
    state.ctl.update(dt, { x: rx * mv.x + fx * mv.y, z: rz * mv.x + fz * mv.y, jump: confirmHeld && !near });

    // Engagement: drones close to the player put the HUD in combat mode.
    for (const d of state.drones) {
      const dist = Math.hypot(d.x - s.x, d.z - s.z);
      if (dist < ENGAGE_IN) state.engaged.add(d); else if (dist > ENGAGE_OUT) state.engaged.delete(d);
    }
    const combat = state.engaged.size > 0 || dev.combat.checked || dev.boss.checked;
    hud.setCombat(combat);
    if (combat) {
      ['chip1', 'chip2', 'chip3', 'chip4'].forEach((a, i) => { if (io.pressed.has(a) && !(devPad && a === 'chip3')) hud.useChip(i); });
      if (io.pressed.has('prev')) hud.select(hud.selected - 1);
      if (io.pressed.has('next')) hud.select(hud.selected + 1);
    }
    hud.tick(dt);
    for (const n of state.nodes) {
      n.obj.userData.crystal.rotation.y += dt * 1.2;
      n.obj.userData.crystal.position.y = 1.0 + Math.sin(now / 500) * 0.06;
    }
  }

  const yaw = cameraYaw();
  player.sync(s, state.env.collision, state.paused ? 0 : dt, yaw);
  for (const d of state.drones) d.sync(state.env.collision, state.paused ? 0 : dt, yaw, s);
  if (state.camMode === 'orbit') {
    // keep orbiting around the player
    const want = new T.Vector3(s.x, s.y + 0.7, s.z), delta = want.sub(orbit.target);
    orbit.target.add(delta); freeCam.position.add(delta); orbit.update();
  } else updateCamera(dt, false);
  if (now - occAt > 60) { occAt = now; updateOccluders(); }

  // World-anchored HUD.
  view().updateMatrixWorld();
  state.drones.forEach((d, i) => hud.enemyBar(i, project(d.x, d.y + 1.25, d.z), d.hp, d.maxHp, hud.combat && state.engaged.has(d)));
  state.nodes.forEach(n => {
    const show = Math.hypot(n.x - s.x, n.z - s.z) < INTERACT_RANGE && Math.abs(n.y - s.y) < 1;
    hud.prompt(n.id, project(n.x, n.y + 1.6, n.z), n.label, show);
  });
  hud.setBoss(dev.boss.checked, 0.72);

  renderer.info.reset();
  renderPass.camera = view();
  if (dev.glow.checked) composer.render(); else renderer.render(scene, view());
  if (SYNC_GPU) renderer.getContext().finish(); // test harness: keep software GPUs from queueing frames

  frames++;
  state.frameMs = state.frameMs * 0.9 + (performance.now() - t0) * 0.1;
  if (now - statAt > 500) {
    state.fps = Math.round(frames * 1000 / (now - statAt)); frames = 0; statAt = now;
    if (state.devOpen) updateStats();
  }
}

function updateStats() {
  const s = state.ctl.state, st = state.env.stats, info = renderer.info.render;
  const floor = s.floor ? state.kit.pieces.get(s.floor.piece)?.name : '—';
  const rows = [
    ['FPS', state.fps], ['Frame (CPU)', state.frameMs.toFixed(1) + ' ms'], ['Draw calls', info.calls], ['Triangles', info.triangles.toLocaleString()],
    ['Modules', st.placements], ['Colliders', st.colliders], ['Player', `${s.x.toFixed(2)}, ${s.y.toFixed(2)}, ${s.z.toFixed(2)}`],
    ['Floor', s.grounded ? floor : 'airborne'], ['Combat', hud.combat ? `on (${state.engaged.size} engaged)` : 'off'], ['Zoom', state.zoom],
  ];
  $('dev-stats').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
}

// ── Start ──────────────────────────────────────────────────────────
async function start() {
  const seg = $('dev-arenas');
  arenas.forEach(a => {
    const b = document.createElement('button');
    b.dataset.nav = ''; b.dataset.arena = a.id;
    b.textContent = a.name.replace(' Arena', '').replace(' Room', '');
    seg.append(b);
  });
  let z = 'medium';
  try { z = localStorage.getItem('rf-zoom') || z; } catch {}
  setZoom(ZOOM[z] ? z : 'medium');
  hud.setHp(state.hp, state.maxHp);
  hud.setGlyphs(input.style);
  fsLabel();
  state.kit = await loadKit({ onProgress: (n, t) => { $('loading').textContent = `Loading relay network ${n}/${t}`; } });
  const fromHash = arenas.findIndex(a => a.id === location.hash.slice(1));
  loadArena(fromHash >= 0 ? fromHash : 0);
  setCamMode('follow');
  addEventListener('resize', resize);
  resize();
  $('loading').textContent = '';
  refreshHint();
  document.body.classList.add('ready');
  requestAnimationFrame(tick);
  // For console poking and automated checks.
  window.relayGame = { state, input, hud, loadArena, setCamMode, setZoom, openPause, openDev, arenas };
}
start().catch(err => { console.error(err); $('loading').textContent = 'Failed to load: ' + err.message; });
