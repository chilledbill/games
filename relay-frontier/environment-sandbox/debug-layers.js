// Sandbox-only helpers: spawn placeholders and collision overlays.
// Nothing here is needed by gameplay; remove or hide these layers freely.

import { THREE as T } from '../tools/asset-viewer/vendor/engine.js';

const COLORS = { player: 0x4dffc3, enemy: 0xff5a6e, walkable: 0x46f0b0, blocking: 0xffa13d };

function label(text, color) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const font = '600 44px "IBM Plex Mono", ui-monospace, monospace';
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 36;
  canvas.width = w; canvas.height = 68;
  ctx.font = font;
  ctx.fillStyle = 'rgba(8,14,22,.82)';
  ctx.beginPath(); ctx.roundRect(2, 2, w - 4, 64, 12); ctx.fill();
  ctx.strokeStyle = '#' + color.toString(16).padStart(6, '0'); ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(text, 18, 36);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set(w / 68 * 0.42, 0.42, 1);
  sprite.userData.label = { aspect: w / 68 };
  sprite.renderOrder = 10;
  return sprite;
}

function ring(color, radius) {
  const mesh = new T.Mesh(new T.RingGeometry(radius * 0.72, radius, 40),
    new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  return mesh;
}

// Player marker: ring + 0.6 × 1.4 m ghost body (the provisional character
// size from the kit brief). Enemy markers: ring + floating diamond.
export function createSpawnMarkers(spawns) {
  const group = new T.Group();
  group.name = 'spawn-markers';
  const ghost = new T.MeshBasicMaterial({ color: COLORS.player, transparent: true, opacity: 0.28, depthWrite: false });
  const p = spawns.player, player = new T.Group();
  const body = new T.Mesh(new T.CapsuleGeometry(0.3, 0.8, 4, 12), ghost);
  body.position.y = 0.7;
  const arrow = new T.Mesh(new T.ConeGeometry(0.16, 0.3, 4), new T.MeshBasicMaterial({ color: COLORS.player }));
  arrow.rotation.x = Math.PI; arrow.position.y = 1.75;
  const tag = label('PLAYER SPAWN', COLORS.player); tag.position.y = 2.25;
  player.add(ring(COLORS.player, 0.55), body, arrow, tag);
  player.position.set(p.x, p.y, p.z);
  group.add(player);

  const diamond = new T.OctahedronGeometry(0.26);
  const enemyMat = new T.MeshBasicMaterial({ color: COLORS.enemy });
  for (const e of spawns.enemies) {
    const marker = new T.Group();
    const gem = new T.Mesh(diamond, enemyMat);
    gem.scale.y = 1.5; gem.position.y = 1.2;
    const stem = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 1, 6), enemyMat);
    stem.position.y = 0.5;
    const tag = label('ENEMY ' + e.label, COLORS.enemy); tag.position.y = 1.85;
    marker.add(ring(COLORS.enemy, 0.5), stem, gem, tag);
    marker.position.set(e.x, e.y, e.z);
    group.add(marker);
  }
  return group;
}

// Walkable floor tops (green) and blocking volumes (orange outlines), each
// merged into a single draw call.
export function createCollisionOverlay(collision) {
  const group = new T.Group();
  group.name = 'collision-overlay';
  const quads = [];
  for (const b of collision.walkable) {
    const y = b.max[1] + 0.025, [x0, , z0] = b.min, [x1, , z1] = b.max, i = 0.04;
    quads.push(x0 + i, y, z0 + i, x0 + i, y, z1 - i, x1 - i, y, z1 - i, x0 + i, y, z0 + i, x1 - i, y, z1 - i, x1 - i, y, z0 + i);
  }
  const floor = new T.BufferGeometry();
  floor.setAttribute('position', new T.Float32BufferAttribute(quads, 3));
  const floorMesh = new T.Mesh(floor, new T.MeshBasicMaterial({
    color: COLORS.walkable, transparent: true, opacity: 0.32, depthWrite: false, side: T.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2,
  }));
  floorMesh.renderOrder = 4;

  const lines = [];
  for (const b of collision.blocking) {
    const c = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [k & 1 ? b.max[0] : b.min[0], k & 2 ? b.max[1] : b.min[1], k & 4 ? b.max[2] : b.min[2]]);
    for (const [a, d] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]])
      lines.push(...c[a], ...c[d]);
  }
  const edges = new T.BufferGeometry();
  edges.setAttribute('position', new T.Float32BufferAttribute(lines, 3));
  const edgeMesh = new T.LineSegments(edges, new T.LineBasicMaterial({ color: COLORS.blocking, transparent: true, opacity: 0.95, depthTest: false }));
  edgeMesh.renderOrder = 5;
  group.add(floorMesh, edgeMesh);
  return group;
}

// Small crosshair that shows where a tap/click landed on the collision world.
export function createProbeMarker() {
  const group = new T.Group();
  const mat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false });
  const r = new T.Mesh(new T.RingGeometry(0.22, 0.3, 32), mat);
  r.rotation.x = -Math.PI / 2;
  const post = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 1.4, 6), mat);
  post.position.y = 0.7;
  group.add(r, post);
  group.renderOrder = 12;
  group.traverse(o => { o.renderOrder = 12; });
  group.visible = false;
  group.userData.material = mat;
  return group;
}

// Keep labels readable when the arena is drawn small (phones): at least
// `px` CSS pixels tall, never smaller than their 0.42 m world size.
export function scaleLabels(group, pixelsPerMetre, px = 15) {
  const h = Math.max(0.42, px / pixelsPerMetre);
  group.traverse(o => { if (o.userData.label) o.scale.set(o.userData.label.aspect * h, h, 1); });
}

export function disposeTree(object) {
  object.traverse(o => {
    o.geometry?.dispose();
    if (o.material) {
      o.material.map?.dispose();
      o.material.dispose();
    }
  });
}
