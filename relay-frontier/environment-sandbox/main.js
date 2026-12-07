// Relay Frontier environment sandbox: scene, cameras, the walkable test
// character and the sandbox UI. Environment construction lives in
// environment.js and collision.js; player movement lives in ../gameplay/.

import { THREE as T, OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, OutputPass } from '../tools/asset-viewer/vendor/engine.js';
import { arenas } from './arenas.js';
import { compileArena } from './layout.js';
import { loadKit, buildEnvironment } from './environment.js';
import { createController } from '../gameplay/controller.js';
import { createPlayerView } from '../gameplay/player-view.js';
import { createInput } from '../gameplay/input.js';
import { createSpawnMarkers, createCollisionOverlay, createProbeMarker, disposeTree, scaleLabels } from './debug-layers.js';

const $ = id => document.getElementById(id);
const fmt = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
const coarse = matchMedia('(pointer: coarse)').matches;
const PITCH = 35 * Math.PI / 180;   // camera tilt below horizontal
const status = $('status');

const canvas = $('scene');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: coarse ? 'low-power' : 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.25 : 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // static world: redraw shadows only on rebuild

const scene = new T.Scene();
scene.background = new T.Color(0x0b121c);
const camera = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
// Free 3D camera for inspecting the models: perspective, orbit and zoom.
const freeCam = new T.PerspectiveCamera(40, 1, 0.1, 300);
const orbit = new OrbitControls(freeCam, canvas);
orbit.enableDamping = false;
orbit.maxPolarAngle = Math.PI * 0.49;
orbit.minDistance = 4;
orbit.maxDistance = 120;
orbit.enabled = false;
const view = () => orbit.enabled ? freeCam : camera;
const FOLLOW_VIEW = 14; // metres of arena visible across the short side when following

scene.add(new T.HemisphereLight(0xdce8ff, 0x2a3550, 1.35));
const sun = new T.DirectionalLight(0xfff3e6, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const rim = new T.DirectionalLight(0x8fb4ff, 0.9);
rim.position.set(6, 4, -8);
scene.add(rim);

// Faint grid far below the decks so void reads as a drop, not a floor.
const abyss = new T.GridHelper(120, 60, 0x1d4a66, 0x15273a);
abyss.position.y = -7;
abyss.material.transparent = true;
abyss.material.opacity = 0.55;
scene.add(abyss);

const composer = new EffectComposer(renderer, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: coarse ? 0 : 4 }));
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.32, 0.25, 0.85);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const probeMarker = createProbeMarker();
scene.add(probeMarker);

const state = { kit: null, env: null, markers: null, overlay: null, index: 0, turn: 0, mode: 'follow', player: null };
const playerView = createPlayerView();
scene.add(playerView.root, playerView.shadow);
const followAt = new T.Vector3();
const input = createInput({ canvas, jumpButton: $('jump'), stickEl: $('stick'), enabled: () => state.mode !== 'orbit' });
const toggles = { markers: $('t-markers'), collision: $('t-collision'), bloom: $('t-bloom') };
toggles.bloom.checked = !coarse;

// The scene renders every frame now that a character moves around.
function draw() {}
function render() {
  renderPass.camera = view();
  if (toggles.bloom.checked) composer.render();
  else renderer.render(scene, view());
}

// Screen space panels on phones: fit content into the strip between them.
function safeStrip() {
  const w = canvas.clientWidth, h = canvas.clientHeight, narrow = w <= 760;
  return {
    w, h, narrow,
    top: narrow ? $('arena-name').closest('.panel').getBoundingClientRect().bottom : 0,
    bottom: narrow ? $('dock').getBoundingClientRect().top : h,
  };
}

function cameraYaw() {
  if (state.mode === 'orbit') return Math.atan2(freeCam.position.x - orbit.target.x, freeCam.position.z - orbit.target.z);
  return Math.PI / 4 + state.turn * Math.PI / 2;
}

// Isometric camera that tracks the player at a fixed zoom.
function followCamera(dt, snap) {
  const s = state.player.state;
  const k0 = 1 - Math.exp(-dt * 8);
  if (snap) followAt.set(s.x, s.y, s.z); else followAt.lerp(new T.Vector3(s.x, s.y, s.z), k0);
  const yaw = cameraYaw(), dist = 60;
  camera.position.set(
    followAt.x + Math.sin(yaw) * Math.cos(PITCH) * dist,
    followAt.y + 0.7 + Math.sin(PITCH) * dist,
    followAt.z + Math.cos(yaw) * Math.cos(PITCH) * dist);
  camera.lookAt(followAt.x, followAt.y + 0.7, followAt.z);
  const { w, h, top, bottom } = safeStrip();
  const k = Math.min(w, bottom - top) / FOLLOW_VIEW; // pixels per metre
  const cy = -(h / 2 - (top + bottom) / 2) / k;
  Object.assign(camera, { left: -w / 2 / k, right: w / 2 / k, top: cy + h / 2 / k, bottom: cy - h / 2 / k });
  camera.updateProjectionMatrix();
  if (snap) scaleLabels(state.markers, k);
}

let last = performance.now(), hudAt = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.player) return;
  // Screen-relative stick → world direction for the current camera.
  const i = input.read(), yaw = cameraYaw();
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const before = { x: state.player.state.x, y: state.player.state.y, z: state.player.state.z };
  const s = state.player.update(dt, { x: rx * i.x + fx * i.y, z: rz * i.x + fz * i.y, jump: i.jump });
  playerView.sync(s, state.env.collision, dt);
  if (state.mode === 'follow') followCamera(dt, false);
  else if (state.mode === 'orbit') {
    // Carry the orbit camera along with the player.
    const d = new T.Vector3(s.x - before.x, s.y - before.y, s.z - before.z);
    orbit.target.add(d); freeCam.position.add(d); orbit.update();
  }
  if (now - hudAt > 150) {
    hudAt = now;
    const floor = s.floor ? state.kit.pieces.get(s.floor.piece)?.name : 'none';
    $('player-info').textContent = `Player · x ${s.x.toFixed(1)}, z ${s.z.toFixed(1)} · ` +
      (s.grounded ? `on ${floor} at ${s.y.toFixed(2)} m` : `airborne at ${s.y.toFixed(2)} m`) +
      (s.respawns ? ` · respawns ${s.respawns}` : '');
  }
  render();
}

// Fixed isometric view: 45° yaw (+ quarter turns), 35° tilt. The frustum is
// fitted to the arena's box so every layout fills the screen.
function frame() {
  const env = state.env;
  document.body.style.setProperty('--dock-h', (canvas.clientHeight - $('dock').getBoundingClientRect().top) + 'px');
  if (!env) return;
  if (state.mode === 'follow') { if (state.player) followCamera(0, true); return; }
  const { bounds } = env.arena;
  const cx = (bounds.minX + bounds.maxX) / 2, cz = (bounds.minZ + bounds.maxZ) / 2;
  const yaw = Math.PI / 4 + state.turn * Math.PI / 2, dist = 60;
  const target = new T.Vector3(cx, 0.6, cz);
  camera.position.set(
    cx + Math.sin(yaw) * Math.cos(PITCH) * dist,
    0.6 + Math.sin(PITCH) * dist,
    cz + Math.cos(yaw) * Math.cos(PITCH) * dist);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const box = new T.Box3(), v = new T.Vector3();
  for (const x of [bounds.minX, bounds.maxX]) for (const z of [bounds.minZ, bounds.maxZ]) for (const y of [-0.5, 4.2]) {
    box.expandByPoint(v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse));
  }
  // On narrow screens the panels stack above and below, so fit the arena
  // into the strip between them.
  const { w, h, narrow, top, bottom } = safeStrip();
  const pad = narrow ? 1.04 : 1.1;
  const width = (box.max.x - box.min.x) * pad, height = (box.max.y - box.min.y) * pad;
  const k = Math.min(w / width, (bottom - top) / height); // pixels per metre
  const ox = (box.max.x + box.min.x) / 2, oy = (box.max.y + box.min.y) / 2;
  const cy = oy - (h / 2 - (top + bottom) / 2) / k;
  Object.assign(camera, { left: ox - w / 2 / k, right: ox + w / 2 / k, top: cy + h / 2 / k, bottom: cy - h / 2 / k });
  camera.updateProjectionMatrix();
  if (!orbit.enabled) scaleLabels(state.markers, k);
  draw();
}

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  freeCam.aspect = w / h;
  freeCam.updateProjectionMatrix();
  frame();
}

function placeSun(bounds) {
  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  // Light from the screen's upper left so shadows fall toward the viewer.
  sun.position.set(-span * 0.8, span * 1.1, -span * 0.15);
  sun.target.position.set(0, 0, 0);
  const cam = sun.shadow.camera, r = span * 0.85;
  Object.assign(cam, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: span * 4 });
  cam.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}

function showArena(index) {
  index = (index + arenas.length) % arenas.length;
  const t0 = performance.now();
  const compiled = compileArena(arenas[index]);
  if (state.env) {
    state.env.dispose();
    disposeTree(state.markers); state.markers.removeFromParent();
    disposeTree(state.overlay); state.overlay.removeFromParent();
  }
  const env = buildEnvironment(state.kit, compiled, { shadows: true });
  Object.assign(state, { env, index });
  state.markers = createSpawnMarkers(env.spawns);
  state.overlay = createCollisionOverlay(env.collision);
  state.markers.visible = toggles.markers.checked;
  state.overlay.visible = toggles.collision.checked;
  scene.add(env.root, state.markers, state.overlay);
  placeSun(compiled.bounds);
  probeMarker.visible = false;
  $('probe').textContent = 'Tap or click the arena to probe collision.';

  document.querySelectorAll('[data-arena]').forEach(b => b.setAttribute('aria-pressed', b.dataset.arena === compiled.id));
  $('arena-name').textContent = compiled.name;
  $('arena-summary').textContent = compiled.summary;
  const s = env.stats, size = `${compiled.cols * 2} × ${compiled.rows * 2} m`;
  $('stats').innerHTML = [
    ['Footprint', size], ['Modules', s.placements], ['Draw calls', s.drawCalls],
    ['Triangles', fmt.format(s.triangles)], ['Colliders', s.colliders],
    ['Build', fmt.format(performance.now() - t0) + ' ms'],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const bad = [env.spawns.player, ...env.spawns.enemies].filter(sp => !sp.valid);
  if (bad.length) console.warn('Spawn markers off walkable floor:', bad.map(b => b.label));
  state.player = createController(env.collision, env.spawns.player);
  playerView.sync(state.player.state, env.collision, 1);
  if (orbit.enabled) resetFree();
  if (location.hash.slice(1) !== compiled.id) history.replaceState(null, '', '#' + compiled.id);
  frame();
}

// Tap/click probe: which surface is here and could a 0.6 × 1.4 m body stand?
const ray = new T.Raycaster(), pointer = new T.Vector2();
let downAt = null;
canvas.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', e => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6 || !state.env) return;
  const rect = canvas.getBoundingClientRect();
  pointer.set((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1);
  ray.setFromCamera(pointer, view());
  const hit = ray.intersectObjects(state.env.meshes, false)[0];
  let point = hit?.point;
  if (!point) point = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3());
  if (!point) return;
  const p = state.env.collision.probe(point.x, point.z, point.y + 0.05);
  const names = Object.fromEntries([...state.kit.pieces.values()].map(k => [k.id, k.name]));
  let text, color;
  const where = `x ${fmt.format(point.x)}, z ${fmt.format(point.z)}`;
  if (!p.ground) { text = `Void · ${where} · no floor, outside the playable space`; color = 0x8899aa; }
  else if (p.walkable) { text = `Walkable · ${where} · floor at ${fmt.format(p.ground.y)} m (${names[p.ground.box.piece]})`; color = 0x46f0b0; }
  else { text = `Blocked · ${where} · ${names[p.blocker.piece]} (${p.blocker.role})`; color = 0xffa13d; }
  $('probe').textContent = text;
  probeMarker.userData.material.color.set(color);
  probeMarker.position.set(point.x, p.ground ? p.ground.y : point.y, point.z);
  probeMarker.visible = true;
  draw();
});

function rotate(step) {
  if (state.mode === 'orbit') setMode('follow');
  state.turn = (state.turn + step + 4) % 4; frame();
}

// Start the free camera from the current isometric angle, in perspective.
function resetFree() {
  const { bounds } = state.env.arena;
  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  const yaw = Math.PI / 4 + state.turn * Math.PI / 2, pitch = 0.62;
  const dist = span * 0.75 / Math.min(1, freeCam.aspect * 1.2); // back off on portrait screens
  const s = state.player.state;
  orbit.target.set(s.x, s.y + 0.7, s.z);
  freeCam.position.set(
    orbit.target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
    orbit.target.y + Math.sin(pitch) * dist,
    orbit.target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  orbit.update();
}

// follow: isometric camera on the player · overview: whole arena · orbit: free 3D
function setMode(mode) {
  state.mode = mode;
  const on = mode === 'orbit';
  orbit.enabled = on;
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === mode));
  if (on) { resetFree(); scaleLabels(state.markers, Infinity); } else frame();
  canvas.style.cursor = on ? 'grab' : 'crosshair';
}

async function start() {
  const nav = $('arenas');
  arenas.forEach((a, i) => {
    const b = document.createElement('button');
    b.dataset.arena = a.id;
    b.innerHTML = `<kbd>${i + 1}</kbd>${a.name.replace(' Arena', '')}`;
    b.onclick = () => showArena(i);
    nav.append(b);
  });
  $('rot-left').onclick = () => rotate(-1);
  $('rot-right').onclick = () => rotate(1);
  document.querySelectorAll('[data-view]').forEach(b => { b.onclick = () => setMode(b.dataset.view); });
  $('respawn').onclick = () => state.player?.respawn();
  orbit.addEventListener('change', draw);
  toggles.markers.onchange = () => { state.markers.visible = toggles.markers.checked; draw(); };
  toggles.collision.onchange = () => { state.overlay.visible = toggles.collision.checked; draw(); };
  toggles.bloom.onchange = draw;
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' && e.key === ' ') return;
    const n = Number(e.key);
    if (n >= 1 && n <= arenas.length) showArena(n - 1);
    else if (e.key === 'q' || e.key === 'Q') rotate(-1);
    else if (e.key === 'e' || e.key === 'E') rotate(1);
    else if (e.key === 'f' || e.key === 'F') setMode('follow');
    else if (e.key === 'o' || e.key === 'O') setMode('overview');
    else if (e.key === 'v' || e.key === 'V') setMode(state.mode === 'orbit' ? 'follow' : 'orbit');
    else if (e.key === 'r' || e.key === 'R') state.player?.respawn();
    else if (e.key === 'c' || e.key === 'C') { toggles.collision.click(); }
    else if (e.key === 'm' || e.key === 'M') { toggles.markers.click(); }
  });

  state.kit = await loadKit({ onProgress: (n, total) => { status.textContent = `Loading terrain kit ${n}/${total}…`; } });
  const fromHash = arenas.findIndex(a => a.id === location.hash.slice(1));
  showArena(fromHash >= 0 ? fromHash : 1);
  new ResizeObserver(resize).observe(canvas);
  addEventListener('hashchange', () => {
    const i = arenas.findIndex(a => a.id === location.hash.slice(1));
    if (i >= 0 && i !== state.index) showArena(i);
  });
  status.textContent = '';
  document.body.classList.add('ready');
  if (coarse) document.body.classList.add('touch');
  requestAnimationFrame(tick);
  // Handy for console poking and automated checks.
  window.relaySandbox = { get env() { return state.env; }, get player() { return state.player; }, input, arenas, showArena, rotate, setMode };
}

start().catch(err => {
  console.error(err);
  status.textContent = 'Sandbox failed to load: ' + err.message;
});
