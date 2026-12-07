// Builds a renderable Relay Frontier environment from a compiled arena.
//
// Gameplay entry point:
//   const kit = await loadKit();
//   const env = buildEnvironment(kit, compileArena(def));
//   scene.add(env.root);            // geometry only
//   env.collision.probe(x, z, y);   // floor + body clearance query
//   env.spawns.player / env.spawns.enemies
//   env.dispose();                  // when switching arenas
//
// Every module is drawn with InstancedMesh: one draw call per mesh part of
// each terrain piece, whatever the arena size. GLB geometry is shared, never
// copied.

import { THREE as T, GLTFLoader } from '../tools/asset-viewer/vendor/engine.js';
import { createCollisionWorld, placeColliders } from './collision.js';

const BASE = new URL('../', import.meta.url); // relay-frontier/

// Loads the 12 terrain GLBs once. Materials with the same name are shared
// across files so the whole kit uses a handful of material instances.
export async function loadKit({ onProgress } = {}) {
  const manifest = await (await fetch(new URL('asset-kit/asset_manifest.json', BASE))).json();
  const entries = manifest.assets.filter(a => a.category === '01_terrain');
  const loader = new GLTFLoader(), materials = new Map(), pieces = new Map();
  let done = 0;
  await Promise.all(entries.map(async entry => {
    const gltf = await loader.loadAsync(new URL('assets/' + entry.output, BASE).href);
    const rootNode = gltf.scene.children.find(n => n.userData.colliders) || gltf.scene;
    gltf.scene.updateMatrixWorld(true);
    const parts = [];
    gltf.scene.traverse(node => {
      if (!node.isMesh) return;
      let optional = false;
      for (let n = node; n; n = n.parent) if (n.userData.optionalPart) optional = true;
      let mat = node.material;
      if (materials.has(mat.name)) { mat.dispose(); mat = materials.get(mat.name); }
      else materials.set(mat.name, mat);
      parts.push({ name: node.name, geometry: node.geometry, material: mat, matrix: node.matrixWorld.clone(), optional });
    });
    pieces.set(entry.id, { id: entry.id, name: entry.name, parts, colliders: rootNode.userData.colliders || [] });
    onProgress?.(++done, entries.length);
  }));
  return { pieces, materials };
}

const _m = new T.Matrix4(), _q = new T.Quaternion(), _up = new T.Vector3(0, 1, 0);
const _p = new T.Vector3(), _s = new T.Vector3(1, 1, 1);

export function buildEnvironment(kit, arena, { shadows = true } = {}) {
  const root = new T.Group();
  root.name = 'environment:' + arena.id;

  // Group placements by piece + whether the optional landing is dropped.
  const groups = new Map();
  for (const p of arena.placements) {
    const key = p.piece + (p.dropOptional ? ':bare' : '');
    if (!groups.has(key)) groups.set(key, { piece: kit.pieces.get(p.piece), bare: !!p.dropOptional, list: [] });
    groups.get(key).list.push(p);
  }

  let triangles = 0, drawCalls = 0;
  const instanced = [];
  const slots = new Map(); // placement -> [{mesh, index, matrix}] for fading
  for (const { piece, bare, list } of groups.values()) {
    if (!piece) throw Error('Missing terrain piece for ' + list[0].piece);
    for (const part of piece.parts) {
      if (bare && part.optional) continue;
      const mesh = new T.InstancedMesh(part.geometry, part.material, list.length);
      mesh.name = `${piece.id}/${part.name}`;
      list.forEach((p, i) => {
        _q.setFromAxisAngle(_up, p.turn * Math.PI / 2);
        _m.compose(_p.set(p.x, p.y, p.z), _q, _s).multiply(part.matrix);
        mesh.setMatrixAt(i, _m);
        if (!slots.has(p)) slots.set(p, []);
        slots.get(p).push({ mesh, index: i, matrix: _m.clone() });
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = shadows && !part.material.transparent;
      mesh.receiveShadow = shadows;
      mesh.userData.placements = list;
      root.add(mesh);
      instanced.push(mesh);
      drawCalls++;
      triangles += list.length * (part.geometry.index ? part.geometry.index.count : part.geometry.attributes.position.count) / 3;
    }
  }

  const boxes = arena.placements.flatMap(p => placeColliders(p, kit.pieces.get(p.piece).colliders));
  const collision = createCollisionWorld(boxes, { bounds: arena.bounds });
  const settle = s => {
    const probe = collision.probe(s.x, s.z);
    return { ...s, y: probe.ground ? probe.ground.y : 0, valid: probe.walkable };
  };
  const spawns = { player: settle(arena.spawns.player), enemies: arena.spawns.enemies.map(settle) };

  // Fading: a faded placement's instances are collapsed and replaced by
  // plain meshes with see-through copies of the materials. Used to keep the
  // player visible behind tall geometry.
  const ZERO = new T.Matrix4().makeScale(0, 0, 0);
  const fadeMats = new Map(), faded = new Map();
  const fadeMat = m => {
    if (!fadeMats.has(m)) {
      const c = m.clone();
      Object.assign(c, { transparent: true, opacity: 0.22, depthWrite: false });
      fadeMats.set(m, c);
    }
    return fadeMats.get(m);
  };
  function setFaded(set) {
    let changed = false;
    for (const [p, group] of faded) {
      if (set.has(p)) continue;
      for (const s of slots.get(p)) { s.mesh.setMatrixAt(s.index, s.matrix); s.mesh.instanceMatrix.needsUpdate = true; }
      group.removeFromParent(); faded.delete(p); changed = true;
    }
    for (const p of set) {
      if (faded.has(p) || !slots.has(p)) continue;
      const group = new T.Group();
      for (const s of slots.get(p)) {
        s.mesh.setMatrixAt(s.index, ZERO); s.mesh.instanceMatrix.needsUpdate = true;
        const m = new T.Mesh(s.mesh.geometry, fadeMat(s.mesh.material));
        m.matrixAutoUpdate = false; m.matrix.copy(s.matrix); m.renderOrder = 6;
        group.add(m);
      }
      root.add(group); faded.set(p, group); changed = true;
    }
    return changed;
  }

  return {
    arena, root, collision, spawns, meshes: instanced, setFaded,
    stats: { placements: arena.placements.length, pieces: groups.size, drawCalls, triangles, colliders: boxes.length },
    // Instanced meshes share the kit's geometry and materials, so only the
    // per-instance buffers are released here.
    dispose() { instanced.forEach(m => m.dispose()); fadeMats.forEach(m => m.dispose()); root.removeFromParent(); },
  };
}
