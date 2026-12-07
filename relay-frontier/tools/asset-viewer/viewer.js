import { THREE as T, OrbitControls, GLTFLoader, EffectComposer, RenderPass, UnrealBloomPass, OutputPass } from './vendor/engine.js';
import { arena } from './layout.js';

const el = id => document.getElementById(id);
const names = ['Standard data floor','Reinforced floor','Transparent hard-light floor','Circuit-patterned floor','Platform edge','Inner platform corner','Outer platform corner','Half-width floor','Elevated platform','Double-height platform','Broken platform edge','Floating platform'];
const format = new Intl.NumberFormat('en', {maximumFractionDigits: 2});
let mode = 'single', selected = 1, revision = 0;
const cache = new Map(), materials = new Map();
const stage = el('stage'), status = el('status');

async function start() {
  const response = await fetch('../../asset-kit/asset_manifest.json');
  if (!response.ok) throw Error('Could not load the asset manifest.');
  const catalog = (await response.json()).assets.filter(a => a.category === '01_terrain');
  const renderer = new T.WebGLRenderer({canvas:el('canvas'),antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new T.Scene();
  scene.background = new T.Color(0x202b33);
  const camera = new T.OrthographicCamera(-2,2,2,-2,.01,160);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.maxPolarAngle = Math.PI;
  orbit.minZoom = .25;
  orbit.maxZoom = 12;
  const fill = new T.HemisphereLight(0xf3f7ff,0x99b4c5,1.9);
  const sun = new T.DirectionalLight(0xfff5eb,2.4);
  sun.position.set(-3,8,5);
  const rim = new T.DirectionalLight(0xb0caff,1.25);
  rim.position.set(5,3,-4);
  scene.add(fill,sun,rim);
  const models = new T.Group(), colliders = new T.Group();
  const grid = new T.GridHelper(80,80,0x52716f,0x45535a);
  grid.material.transparent = true;
  grid.material.opacity = .36;
  scene.add(models,colliders,grid);
  const target = new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples)});
  const composer = new EffectComposer(renderer,target);
  composer.addPass(new RenderPass(scene,camera));
  const bloom = new UnrealBloomPass(new T.Vector2(1,1),.20,.2,.86);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const scaleGuide = new T.Mesh(new T.CapsuleGeometry(.3,.8,3,8),
    new T.MeshStandardMaterial({color:0xccdfce,roughness:.9}));
  scaleGuide.position.set(-1,.7,1.2);
  scaleGuide.visible = false;
  scene.add(scaleGuide);
  scaleGuide.updateMatrixWorld();
  const loader = new GLTFLoader();
  const edges = new T.EdgesGeometry(new T.BoxGeometry());
  const outlines = Object.fromEntries([['walkable',0x76ffd4],['blocking',0xffa748]].map(([key,color]) =>
    [key,new T.LineBasicMaterial({color,depthTest:false,transparent:true,opacity:.94})]));
  let frame = 0, vertical = 3, horizontal = 3;
  const bounds = new T.Box3();
  function draw() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (bloom.strength > 0) composer.render();
      else renderer.render(scene,camera);
    });
  }
  function resize() {
    const {clientWidth:w,clientHeight:h} = stage;
    renderer.setSize(w,h,false);
    composer.setSize(w,h);
    const aspect = w/h, half = Math.max(vertical,horizontal/aspect)/2;
    Object.assign(camera,{left:-half*aspect,right:half*aspect,top:half,bottom:-half});
    camera.updateProjectionMatrix();
    draw();
  }
  function iso() {
    if (bounds.isEmpty()) return;
    const center = bounds.getCenter(new T.Vector3());
    camera.position.copy(center).addScalar(18);
    orbit.target.copy(center);
    orbit.update();
    camera.updateMatrixWorld();
    const projected = new T.Box3(), vertex = new T.Vector3();
    const objects = [models];
    if (scaleGuide.visible) objects.push(scaleGuide);
    for (const root of objects) root.traverse(node => {
      if (!node.isMesh) return;
      const positions = node.geometry.attributes.position;
      for (let i=0;i<positions.count;i++) {
        vertex.fromBufferAttribute(positions,i).applyMatrix4(node.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        projected.expandByPoint(vertex);
      }
    });
    const extent = projected.getSize(new T.Vector3());
    const offset = projected.getCenter(new T.Vector3());
    offset.z = 0;
    offset.applyQuaternion(camera.quaternion);
    orbit.target.add(offset);
    camera.position.add(offset);
    horizontal = extent.x*1.20;
    vertical = extent.y*(mode==='single'?1.58:1.43);
    camera.zoom = 1;
    orbit.update();
    resize();
  }
  async function read(n) {
    const url = '../../assets/'+catalog[n-1].output;
    const response = await fetch(url);
    if (!response.ok) throw Error('Could not load '+catalog[n-1].id);
    const bytes = await response.arrayBuffer(), gltf = await loader.parseAsync(bytes,'');
    let triangles = 0, boxes;
    gltf.scene.traverse(node => {
      if (node.userData.colliders) boxes = node.userData.colliders;
      if (!node.isMesh) return;
      triangles += (node.geometry.index || node.geometry.attributes.position).count/3;
      const mat = node.material;
      if (materials.has(mat.name)) {
        node.material = materials.get(mat.name);
        if (mat !== node.material) mat.dispose();
      } else materials.set(mat.name,mat);
    });
    return {scene:gltf.scene,boxes,triangles,bytes:bytes.byteLength,url};
  }
  function load(n) {
    if (!cache.has(n)) cache.set(n,read(n).catch(err => {cache.delete(n);throw err;}));
    return cache.get(n);
  }
  async function show() {
    const request = ++revision, single = mode==='single';
    const placements = single ? [[selected,0,0,0]] : mode==='arena' ? arena :
      catalog.map((_,i) => {
        const across = (i%4-1.5)*3.25, depth = (Math.floor(i/4)-1)*5.4;
        return [i+1,(across+depth)/Math.SQRT2,0,(depth-across)/Math.SQRT2];
      });
    const title = single ? names[selected-1] : mode==='arena' ? 'Modular test environment' : 'Terrain collection';
    el('title').textContent = title;
    el('eyebrow').textContent = single ? 'TERRAIN / '+catalog[selected-1].id :
      mode==='arena' ? '3 × 3 DECK / 1.4 M SCALE FIGURE' : 'COLLECTION / 12 MODELS';
    document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
    document.querySelectorAll('nav button').forEach((b,i)=>b.setAttribute('aria-pressed',single && selected===i+1));
    el('mobile-library').value = single ? selected : '';
    status.textContent = 'Loading terrain…';
    el('download').hidden = true;
    try {
      const assets = await Promise.all(placements.map(([n])=>load(n)));
      if (request!==revision) return;
      models.clear();
      colliders.clear();
      let triangles = 0;
      assets.forEach((asset,i)=>{
        const [,x,y,z,turn=0] = placements[i], object = asset.scene.clone();
        object.position.set(x,y,z);
        object.rotation.y = turn*Math.PI/2;
        if (mode==='arena') {
          let optional;
          object.traverse(node=>{if (node.userData.optionalPart) optional=node;});
          if (optional) {
            optional.traverse(node=>{
              if (node.isMesh) triangles -= (node.geometry.index || node.geometry.attributes.position).count/3;
            });
            optional.removeFromParent();
          }
        }
        models.add(object);
        const group = new T.Group();
        group.position.copy(object.position);
        group.rotation.copy(object.rotation);
        for (const box of asset.boxes) {
          if (box.optionalPart && mode==='arena') continue;
          const line = new T.LineSegments(edges,outlines[box.role]);
          line.renderOrder = 3;
          line.position.fromArray(box.center);
          line.scale.fromArray(box.size);
          group.add(line);
        }
        colliders.add(group);
        triangles += asset.triangles;
      });
      materials.forEach(mat=>{mat.wireframe=el('wire').checked;});
      scaleGuide.visible = mode==='arena';
      bounds.setFromObject(models,true);
      grid.position.y = bounds.min.y-.012;
      el('dimensions').textContent = bounds.getSize(new T.Vector3()).toArray().map(v=>format.format(v)).join(' × ')+' m';
      el('tris').textContent = format.format(triangles);
      const total = [...new Set(assets)].reduce((sum,a)=>sum+a.bytes,0);
      el('bytes').textContent = format.format(total/1024)+' KiB';
      el('download').hidden = !single;
      if (single) el('download').href = assets[0].url;
      status.textContent = '';
      iso();
    } catch (err) { if (request===revision) status.textContent=err.message; }
  }
  function select(n) { selected=n;mode='single';show(); }
  catalog.forEach((asset,i)=>{
    const button = document.createElement('button'), thumb = document.createElement('span');
    thumb.className='thumb';
    thumb.style.backgroundPosition = (i%4)*100/3+'% '+Math.floor(i/4)*50+'%';
    button.append(thumb,names[i]);
    button.title = asset.id+' · '+asset.name;
    button.onclick = ()=>select(i+1);
    el('library').append(button);
    el('mobile-library').add(new Option(names[i],i+1));
  });
  el('mobile-library').onchange=e=>select(Number(e.target.value));
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;show();});
  el('iso').onclick=iso;
  el('grid').onchange=e=>{grid.visible=e.target.checked;draw();};
  colliders.visible = false;
  el('collision').onchange=e=>{colliders.visible=e.target.checked;draw();};
  el('wire').onchange=e=>{materials.forEach(m=>{m.wireframe=e.target.checked;});draw();};
  el('light').oninput=e=>{fill.intensity=e.target.value*1.9;sun.intensity=e.target.value*2.4;rim.intensity=e.target.value*1.25;draw();};
  el('bloom').oninput=e=>{bloom.strength=Number(e.target.value);draw();};
  new ResizeObserver(resize).observe(stage);
  orbit.addEventListener('change',draw);
  await show();
}
start().catch(err=>{status.textContent='Viewer unavailable. '+err.message;});
