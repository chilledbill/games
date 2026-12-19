import * as THREE from 'three';
import {createPoseSolver} from './rider-pose.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {guidePoints,buildGuide,guideColor,guideAdvice,guideTarget} from './guide.mjs';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {obstacles,newEscape,advanceEscape,maxGap} from './escape.mjs';
import {clamp,mix,wrap,defaults,roadWidth,length,track,turns,sample,newRun,tick} from './physics.mjs';
const $=id=>document.getElementById(id), storageKey='downhill-lab-v015';
let cfg={...defaults,mode:'freestyle'};try{const current=localStorage.getItem(storageKey),saved=JSON.parse(current||localStorage.getItem('downhill-lab-v011'));for(const k in defaults) if(saved&&typeof saved[k]===typeof defaults[k]&&(k!=='mode'||current))cfg[k]=saved[k];if(!['freestyle','auto','manual','progressive'].includes(cfg.mode))cfg.mode='freestyle';}catch{}
const canvas=$('view'), loading=$('loading'), start=$('start'), hint=$('hint');
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){$('loadingText').textContent='WebGL is unavailable in this browser.';throw e;}
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9cbdc8);scene.fog=new THREE.FogExp2(0x9cbdc8,.0042);
const camera=new THREE.PerspectiveCamera(cfg.fov,1,.15,900);
scene.add(new THREE.HemisphereLight(0xe2f1ff,0x6e8271,2.1));
const sun=new THREE.DirectionalLight(0xffe4ba,2.6);sun.position.set(-30,55,15);scene.add(sun);scene.add(sun.target);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:48});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00025;sun.shadow.normalBias=.022;
function mesh(geo,color,rough=1){return new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:rough}));}
function ribbon(left,right,offset,color,segments=track){
 const pos=[],idx=[],uv=[];for(let i=0;i<segments.length;i++){const p=segments[i],nx=Math.cos(p.heading),nz=Math.sin(p.heading);for(const d of [left,right]){pos.push(p.x+nx*d,p.y+offset,p.z+nz*d);uv.push(d/3,p.s/3);}if(i){const k=i*2;idx.push(k-2,k-1,k,k-1,k+1,k);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();const m=mesh(g,color);m.material.side=THREE.DoubleSide;scene.add(m);return m;
}
const roadMesh=ribbon(-roadWidth/2,roadWidth/2,0,0xaeb6b9);roadMesh.receiveShadow=true;
// A small repeatable asphalt texture gives optical flow without a heavy asset.
const surface=document.createElement('canvas');surface.width=surface.height=256;
const paint=surface.getContext('2d'),pixels=paint.createImageData(256,256);
let textureSeed=743;const noise=()=>{textureSeed=(Math.imul(textureSeed,1664525)+1013904223)>>>0;return textureSeed/4294967296;};
for(let i=0;i<256*256;i++){const v=clamp(88+noise()*38+(noise()<.06?30:0),0,255);pixels.data.set([v,v,v,255],i*4);}
paint.putImageData(pixels,0,0);
for(let i=0;i<1700;i++){paint.fillStyle=noise()<.5?'rgba(0,0,0,.13)':'rgba(220,220,220,.16)';paint.fillRect(noise()*256,noise()*256,1+noise()*2,1+noise()*4);}
const asphalt=new THREE.CanvasTexture(surface);asphalt.wrapS=asphalt.wrapT=THREE.RepeatWrapping;asphalt.colorSpace=THREE.SRGBColorSpace;asphalt.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());roadMesh.material.map=asphalt;
ribbon(-roadWidth/2-1,-roadWidth/2,-.018,0xa9a08a);ribbon(roadWidth/2,roadWidth/2+1,-.018,0xa9a08a);
ribbon(-roadWidth/2+.12,-roadWidth/2+.23,.018,0xdfe7dc);ribbon(roadWidth/2-.23,roadWidth/2-.12,.018,0xdfe7dc);
// Center dashes are collected into one mesh for mobile performance.
const dashPos=[],dashIndex=[];for(let s=2;s<length-2;s+=9){const a=sample(s),b=sample(s+3.5),k=dashPos.length/3;for(const p of [a,b])for(const d of [-.065,.065])dashPos.push(p.x+Math.cos(p.heading)*d,p.y+.025,p.z+Math.sin(p.heading)*d);dashIndex.push(k,k+1,k+2,k+1,k+3,k+2);}
const dashGeo=new THREE.BufferGeometry();dashGeo.setAttribute('position',new THREE.Float32BufferAttribute(dashPos,3));dashGeo.setIndex(dashIndex);dashGeo.computeVertexNormals();let dashes=mesh(dashGeo,0xf4c76b);dashes.material.side=THREE.DoubleSide;scene.add(dashes);
// Draw a narrow chevron trail just above the asphalt. Only nearby segments
// render, so switchbacks in the distance don't show misleading red/green lines.
const guidePos=[];
for(let i=0;i<guidePoints.length-1;i++){const a=guidePoints[i],b=guidePoints[i+1],dx=b.x-a.x,dz=b.z-a.z,dist=Math.hypot(dx,dz)||1,nx=-dz/dist,nz=dx/dist;
 const point=(t,w)=>[mix(a.x,b.x,t)+nx*w,mix(a.y,b.y,t)+.065,mix(a.z,b.z,t)+nz*w];
 const l=point(.12,-.19),r=point(.12,.19),lt=point(.78,-.19),rt=point(.78,.19),tip=point(.96,0);
 // A short shaft and tapered nose create a direction-readable trail.
 for(const v of [l,r,lt,r,rt,lt,lt,rt,tip])guidePos.push(...v);
}
const guideGeo=new THREE.BufferGeometry();guideGeo.setAttribute('position',new THREE.Float32BufferAttribute(guidePos,3));
const colors=new Float32Array(guidePos.length);const colorAttr=new THREE.BufferAttribute(colors,3);colorAttr.setUsage(THREE.DynamicDrawUsage);guideGeo.setAttribute('color',colorAttr);
const racingLine=new THREE.Mesh(guideGeo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,depthWrite:false,transparent:true,opacity:.94}));scene.add(racingLine);
const palette={green:new THREE.Color(0x38e56b),amber:new THREE.Color(0xffc43f),red:new THREE.Color(0xff4444)};
let guidePlan=buildGuide(cfg),guideKey='';
function syncGuide(){const key=[cfg.mode,cfg.maxSpeed,cfg.brake,cfg.accel,cfg.gripLimit].join('|');if(key!==guideKey){guidePlan=buildGuide(cfg);guideKey=key;}}
function drawGuide(p,input){
 syncGuide();racingLine.visible=cfg.racingLine;if(!cfg.racingLine)return null;
 const first=Math.max(0,Math.floor((p.s-4)/2)),last=Math.min(guidePoints.length-1,Math.ceil((p.s+140)/2));
 for(let i=first;i<last;i++){const col=palette[guideColor(guidePlan,guidePoints[i].s,p.speed)];for(let v=0;v<9;v++){const j=(i*9+v)*3;colors[j]=col.r;colors[j+1]=col.g;colors[j+2]=col.b;}}
 colorAttr.needsUpdate=true;guideGeo.setDrawRange(first*9,(last-first)*9);
 return guideAdvice(guidePlan,p.s,p.speed,Boolean(input.slide));
}
// Narrow terrain shoulders stay within the minimum inside radius of the
// hairpins. A descending rock skirt avoids wide ribbon geometry cutting across
// the adjacent switchback above or below the rider.
function land(side){const pos=[],ix=[],widths=[5.4,8,11,13.5,14.0];for(let i=0;i<track.length;i++){const p=track[i],nx=Math.cos(p.heading),nz=Math.sin(p.heading);for(let j=0;j<widths.length;j++){const d=widths[j];const h=j===0?-.04:j===widths.length-1?Math.min(-5,15-p.y):(-.38*j+Math.sin(p.s*.033+j)*j*.19);pos.push(p.x+nx*d*side,p.y+h,p.z+nz*d*side);}
if(i)for(let j=0;j<widths.length-1;j++){let k=i*widths.length+j,prev=k-widths.length;ix.push(prev,prev+1,k,prev+1,k+1,k);}}
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();const m=mesh(g,side<0?0x789067:0x87976f);m.material.side=THREE.DoubleSide;scene.add(m);}
land(-1);land(1);
const ground=mesh(new THREE.PlaneGeometry(3500,3500),0x778d7d);ground.rotation.x=-Math.PI/2;ground.position.set(0,15,-150);scene.add(ground);
// Reused scenery geometry: roadside posts, conifers and distant rock formations.
let seed=31;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const dummy=new THREE.Object3D();
function instances(geo,color,items){const im=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({color,roughness:1}),items.length);items.forEach((it,i)=>{dummy.position.set(...it.p);if(it.q)dummy.quaternion.fromArray(it.q);else dummy.rotation.set(...(it.r||[0,0,0]));dummy.scale.set(...(it.scale||[1,1,1]));dummy.updateMatrix();im.setMatrixAt(i,dummy.matrix);});scene.add(im);return im;}
let trunks=[],leaves=[],posts=[],rails=[],rocks=[],scrub=[];for(let s=8;s<length-6;s+=4){const p=sample(s),nx=Math.cos(p.heading),nz=Math.sin(p.heading);for(const side of [-1,1]){const f=5.0*side;if(side===-1||Math.abs(p.k)>.005){posts.push({p:[p.x+nx*f,p.y+.35,p.z+nz*f]});const q=sample(s+4),a=new THREE.Vector3(p.x+nx*f,p.y+.55,p.z+nz*f),b=new THREE.Vector3(q.x+Math.cos(q.heading)*f,q.y+.55,q.z+Math.sin(q.heading)*f),v=b.clone().sub(a);rails.push({p:a.clone().add(b).multiplyScalar(.5).toArray(),q:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),v.clone().normalize()).toArray(),scale:[1,1,v.length()/4]});}
 if(rand()<.70){const d=(5.7+rand()*1.3)*side;const h=.25+rand()*.6;scrub.push({p:[p.x+nx*d,p.y-.16,p.z+nz*d],scale:[.3+rand()*.5,h,.3+rand()*.45],r:[0,rand()*6.28,0]});}if(rand()<.32){const dist=(8+rand()*4)*side;const h=3+rand()*3,off=-.8;const base=[p.x+nx*dist,p.y+off,p.z+nz*dist];trunks.push({p:[base[0],base[1]+h*.24,base[2]],scale:[1,h*.48,1]});leaves.push({p:[base[0],base[1]+h*.66,base[2]],scale:[h*.29,h*.75,h*.29]});}if(rand()<.075){rocks.push({p:[p.x+nx*10*side,p.y,p.z+nz*10*side],scale:[1+rand()*2,1+rand()*2,1+rand()*2],r:[rand(),rand(),rand()]});}}}
instances(new THREE.DodecahedronGeometry(1,0),0x607747,scrub);
instances(new THREE.CylinderGeometry(.13,.18,1,5),0x63594b,trunks);instances(new THREE.ConeGeometry(1,1,6),0x405f4b,leaves);
instances(new THREE.BoxGeometry(.1,.9,.1),0xb6c1ba,posts);instances(new THREE.BoxGeometry(.1,.14,4),0xb0bab8,rails);instances(new THREE.DodecahedronGeometry(1,0),0x718078,rocks);
// Roadside chevrons preview the next corner without screen clutter.
const signs=[],signPosts=[],leftArrows=[],rightArrows=[];
for(const [start,len,angle] of turns){for(const fraction of [.06,.36,.64]){const p=sample(start+len*fraction),side=-Math.sign(angle),offset=5.55*side,nx=Math.cos(p.heading),nz=Math.sin(p.heading),yaw=-p.heading;
 const x=p.x+nx*offset,z=p.z+nz*offset;
 signPosts.push({p:[x,p.y+.55,z]});signs.push({p:[x,p.y+1.13,z],r:[0,yaw,0]});
 (angle>0?rightArrows:leftArrows).push({p:[x+Math.sin(yaw)*.043,p.y+1.13,z+Math.cos(yaw)*.043],r:[0,yaw,0]});
}}
instances(new THREE.BoxGeometry(.075,1.22,.075),0x6c7576,signPosts);
instances(new THREE.BoxGeometry(.92,.53,.06),0xffc344,signs);
function arrowGeo(dir){const shape=new THREE.Shape();const points=[[-.27,.16],[-.07,.16],[.24,0],[-.07,-.16],[-.27,-.16],[.04,0]];shape.moveTo(points[0][0]*dir,points[0][1]);for(const [x,y] of points.slice(1))shape.lineTo(x*dir,y);shape.closePath();return new THREE.ShapeGeometry(shape);}
instances(arrowGeo(1),0x20292b,rightArrows);instances(arrowGeo(-1),0x20292b,leftArrows);
// Low-poly, highly visible road work props. A struck prop tumbles aside and is
// disabled for the remainder of the run.
const roadwork=obstacles.map(o=>{
 const g=new THREE.Group(),p=sample(o.s);g.position.set(p.x+Math.cos(p.heading)*o.lateral,p.y+.02,p.z+Math.sin(p.heading)*o.lateral);g.rotation.order='YXZ';g.rotation.set(-Math.atan(p.grade),-p.heading,0);
 const prop=new THREE.Group();g.add(prop);
 function piece(geo,color,x,y,z,rx=0,ry=0,rz=0){const m=mesh(geo,color);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);prop.add(m);return m;}
 if(o.type==='cones'){
  for(const x of [-.45,.45]){piece(new THREE.BoxGeometry(.46,.07,.46),0x20262b,x,.035,0);piece(new THREE.CylinderGeometry(.035,.20,.70,9),0xff781e,x,.38,0);piece(new THREE.CylinderGeometry(.06,.10,.13,9),0xfff2d3,x,.48,0);}
 }else{
  for(const x of [-.68,.68]){piece(new THREE.BoxGeometry(.18,.07,.65),0x313b40,x,.05,0);piece(new THREE.BoxGeometry(.11,.78,.12),0x38464a,x,.42,0);}
  piece(new THREE.BoxGeometry(1.7,.44,.15),0xff8b24,0,.62,0);
  for(const x of [-.60,-.20,.20,.60])piece(new THREE.BoxGeometry(.17,.39,.018),0x292a2b,x,.62,.086,0,0,-.33);
 }
 scene.add(g);return {o,g,prop};
});
function showRoadwork(player,run){
 for(const {o,g,prop} of roadwork){const age=run.hits.has(o.id)?run.elapsed-run.hitTimes.get(o.id):-1;
  g.visible=o.s>player.s-28&&o.s<player.s+155&&(age<0||age<1.0);
  prop.position.set(age<0?0:(o.lateral<0?-1:1)*age*1.6,age<0?0:Math.sin(Math.min(1,age)*Math.PI)*.4,age<0?0:age*.55);
  prop.rotation.set(age<0?0:age*1.8,age<0?0:age*.6,age<0?0:(o.lateral<0?1:-1)*age*2.1);
 }
}
const boardRoot=new THREE.Group();scene.add(boardRoot);
const deck=mesh(new THREE.BoxGeometry(.27,.055,1.05),0xf2a34a,.7);deck.position.y=.125;boardRoot.add(deck);
const grip=mesh(new THREE.BoxGeometry(.245,.012,1.015),0x202a2a);grip.position.y=.159;boardRoot.add(grip);
for(const z of [-.36,.36])for(const x of [-.15,.15]){let wheel=mesh(new THREE.CylinderGeometry(.06,.06,.05,12),0x202b31,.5);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.061,z);boardRoot.add(wheel);wheel.castShadow=true;}deck.castShadow=true;
const riderRoot=new THREE.Group();riderRoot.position.y=.18;riderRoot.rotation.y=Math.PI/2;boardRoot.add(riderRoot);
const shadow=new THREE.Mesh(new THREE.CircleGeometry(.58,22),new THREE.MeshBasicMaterial({color:0x101e23,transparent:true,opacity:.28,depthWrite:false}));shadow.rotation.x=-Math.PI/2;scene.add(shadow);
const sparksGeo=new THREE.BufferGeometry(),sparkN=48,sparkPos=new Float32Array(sparkN*3);sparksGeo.setAttribute('position',new THREE.BufferAttribute(sparkPos,3));const sparks=new THREE.Points(sparksGeo,new THREE.PointsMaterial({color:0xffbb59,size:.077,transparent:true,opacity:.95,depthWrite:false}));scene.add(sparks);sparks.visible=false;
let poseBones=[],poses=[],riderLoaded=false, fallback=null,rivalRoot=null;const rig={};
function fallbackRider(){const torso=mesh(new THREE.CapsuleGeometry(.2,.36,3,6),0x283f48),head=mesh(new THREE.SphereGeometry(.17,10,8),0xe0ae64);torso.position.y=.79;head.position.y=1.22;fallback=new THREE.Group();fallback.add(torso,head);riderRoot.add(fallback);}
async function loadRider(){try{
 let data=await fetch('./assets/rider.glb.gz');if(!data.ok)throw Error('asset not found');let bytes=await data.arrayBuffer();if(new Uint8Array(bytes)[0]===31){if(!globalThis.DecompressionStream)throw Error('Browser does not support gzip assets');bytes=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}const gltf=await new Promise((resolve,reject)=>new GLTFLoader().parse(bytes,'',resolve,reject));
 riderRoot.add(gltf.scene);gltf.scene.traverse(o=>{if(o.isBone){poseBones.push(o);rig[o.name.replace(/[^a-zA-Z0-9]/g,'').toLowerCase()]=o;}if(o.isMesh){o.frustumCulled=false;o.castShadow=true;}});const clip=gltf.animations[0];if(clip){const mixer=new THREE.AnimationMixer(gltf.scene);const action=mixer.clipAction(clip);action.setLoop(THREE.LoopOnce);action.clampWhenFinished=true;action.play();for(const t of [1/30,31/30,61/30,91/30]){mixer.setTime(Math.min(t,clip.duration-.0001));poses.push(poseBones.map(b=>({p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()})));}mixer.stopAllAction();}
 riderLoaded=true;
 }catch(err){console.error('Rider failed',err);fallbackRider();}
 rivalRoot=cloneSkinned(boardRoot);const red=new THREE.Color(0xc63443);let i=0;rivalRoot.traverse(o=>{if(o.isMesh){const mats=Array.isArray(o.material)?o.material:[o.material];const tinted=mats.map(m=>{const n=m.clone();if(n.color)n.color.lerp(red,.67);return n;});o.material=Array.isArray(o.material)?tinted:tinted[0];}if(o.isBone&&poses.length===4){const pose=poses[1][i++];if(pose){o.position.copy(pose.p);o.quaternion.copy(pose.q);o.scale.copy(pose.s);}}});scene.add(rivalRoot);rivalRoot.visible=false;
 $('loadingText').textContent=riderLoaded?'Ready to ride.':'Rider unavailable — placeholder loaded.';start.hidden=false;}
let activeMode=cfg.mode;let player=newRun(),escape=newEscape(cfg.escapeMode),paused=true,started=false,steer=0,tuck=false,slide=false,steerPointer=null,lastTime=performance.now(),accumulator=0,camInit=false,visualSlide=0,lean=0,poseMix=[1,0,0,0],lastHit=0,lastSlideFeedback=false,lastObstacles=0,best=Infinity,bestDistance=0;try{best=Number(localStorage.getItem('downhill-best-escape-v014'))||Infinity;bestDistance=Number(localStorage.getItem('downhill-best-distance-v014'))||0;}catch{}
const keys=new Set();
const clearControls=()=>{steer=0;tuck=false;slide=false;steerPointer=null;keys.clear();$('thumb').style.left='50%';for(const id of ['slide','tuck'])$(id).classList.remove('held');};
const reset=()=>{skidIndex=skidCount=0;skidPrev=null;skidGeo.setDrawRange(0,0);poseSolver.reset();activeMode=cfg.mode;poseMix=[1,0,0,0];lean=0;player=newRun();escape=newEscape(cfg.escapeMode);clearControls();lastHit=0;lastObstacles=0;lastSlideFeedback=false;camInit=false;visualSlide=0;accumulator=0;started=true;paused=false;$('finish').hidden=true;loading.hidden=true;};
function updateSteer(e){const rect=$('steer').getBoundingClientRect();steer=clamp((e.clientX-rect.left-rect.width/2)/(rect.width*.39),-1,1);$('thumb').style.left=50+steer*31+'%';}
$('steer').addEventListener('pointerdown',e=>{if(steerPointer!==null)return;e.preventDefault();steerPointer=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);updateSteer(e);});
$('steer').addEventListener('pointermove',e=>{if(e.pointerId===steerPointer)updateSteer(e);});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])$('steer').addEventListener(ev,e=>{if(e.pointerId===steerPointer){steerPointer=null;steer=0;$('thumb').style.left='50%';}});
for(const id of ['tuck','slide']){let pointer=null;const el=$(id);function set(v){if(id==='tuck')tuck=v;else slide=v;el.classList.toggle('held',v);}el.addEventListener('pointerdown',e=>{if(pointer!==null&&el.hasPointerCapture(pointer))return;e.preventDefault();pointer=e.pointerId;el.setPointerCapture(pointer);set(true);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,e=>{if(e.pointerId===pointer){pointer=null;set(false);}});}
window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))e.preventDefault();keys.add(e.code);if(e.code==='KeyR'&&started)reset();});window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clearControls);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearControls();lastTime=performance.now();});
start.onclick=reset;$('restart').onclick=()=>{if(started){$('tuning').hidden=true;reset();}};$('again').onclick=reset;$('fullscreen').onclick=async()=>{try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen();try{await screen.orientation.lock('landscape');}catch{}}else await document.exitFullscreen();}catch{}};
const controls=[['maxSpeed','Top speed (km/h)',65,140,1],['accel','Acceleration',2,9,.1],['steer','Steering',.5,2.4,.05],['grip','Steering assist',0,1.6,.05],['gripLimit','Normal turning grip',3,15,.1],['brake','Slide braking',3,20,.5],['slideTurn','Slide turning',.7,2.4,.05],['tuck','Tuck acceleration',1,1.6,.05],['cameraDistance','Camera distance',3,10,.1],['cameraHeight','Camera height',1.4,5,.1],['fov','Camera FOV',50,90,1],['shake','Camera shake',0,1,.05]];
const descriptions={freestyle:'NEW · Hold SLIDE, steer to swing the deck across your momentum. Release to smoothly regain grip.',auto:'Hold to use an assisted strong slide. Steer to change direction.',manual:'Hold and steer more sharply to increase slide angle and braking.',progressive:'Hold longer for a stronger slide and deeper crouch.'};
function updateTuning(){ $('modeSelect').value=cfg.mode;$('modeInfo').textContent=descriptions[cfg.mode];$('vibration').checked=cfg.vibration;$('racingLine').checked=cfg.racingLine;$('escapeMode').checked=cfg.escapeMode;for(const [k] of controls){$('s-'+k).value=cfg[k];$('o-'+k).textContent=Number(cfg[k]).toFixed(k==='maxSpeed'||k==='fov'?0:2);}}
for(const [k,label,min,max,step] of controls){const row=document.createElement('div');row.className='sliderRow';const title=document.createElement('span');title.textContent=label;const input=document.createElement('input');input.type='range';input.id='s-'+k;input.min=min;input.max=max;input.step=step;input.setAttribute('aria-label',label);const out=document.createElement('output');out.id='o-'+k;row.append(title,input,out);$('sliders').append(row);input.addEventListener('input',()=>{cfg[k]=Number(input.value);out.textContent=Number(cfg[k]).toFixed(step===1?0:2);});}
$('modeSelect').onchange=e=>{cfg.mode=e.target.value;updateTuning();};$('vibration').onchange=e=>cfg.vibration=e.target.checked;$('racingLine').onchange=e=>{cfg.racingLine=e.target.checked;};$('escapeMode').onchange=e=>{cfg.escapeMode=e.target.checked;};$('defaults').onclick=()=>{cfg={...defaults,mode:'freestyle'};updateTuning();};const tune=()=>{clearControls();paused=true;updateTuning();$('tuning').hidden=false;$('finish').hidden=true;};$('settings').onclick=tune;$('finishTune').onclick=tune;
function resume(save){if(save)try{localStorage.setItem(storageKey,JSON.stringify(cfg));}catch{}$('tuning').hidden=true;if(started&&(escape.enabled!==cfg.escapeMode||activeMode!==cfg.mode)){reset();return;}if(player.finished||escape.caught) {$('finish').hidden=false;return;}paused=!started;lastTime=performance.now();}$('closeTuning').onclick=()=>resume(false);$('save').onclick=()=>resume(true);
function getInput(){let s=steer,t=tuck,d=slide; if(keys.has('ArrowLeft')||keys.has('KeyA'))s=-1;if(keys.has('ArrowRight')||keys.has('KeyD'))s=1;if(keys.has('ArrowUp')||keys.has('KeyW'))t=true;if(keys.has('Space')||keys.has('ArrowDown')||keys.has('KeyS'))d=true;const pad=navigator.getGamepads?.()[0];if(pad){if(Math.abs(pad.axes[0])>.13)s=pad.axes[0];t=t||pad.buttons[7]?.pressed;d=d||pad.buttons[6]?.pressed;}return {steer:s,tuck:t,slide:d};}
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(canvas.width!==Math.round(w*renderer.getPixelRatio())||canvas.height!==Math.round(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();}window.addEventListener('resize',resize);resize();
const vec=new THREE.Vector3(),look=new THREE.Vector3(),lookSmooth=new THREE.Vector3(),nextCam=new THREE.Vector3(),tmpQ=new THREE.Quaternion(),tmpP=new THREE.Vector3(),tmpS=new THREE.Vector3();
// Contact IK uses named bones in the supplied rig. Correct the two-joint
// arm in world space, keeping the original pose as the preferred elbow bend.
const poseSolver=createPoseSolver(rig,boardRoot);
// Short rolling skid trails are laid in world space, not parented to the deck.
const skidN=480,skidPositions=new Float32Array(skidN*6),skidGeo=new THREE.BufferGeometry();skidGeo.setAttribute('position',new THREE.BufferAttribute(skidPositions,3).setUsage(THREE.DynamicDrawUsage));skidGeo.setDrawRange(0,0);
const skidMesh=new THREE.LineSegments(skidGeo,new THREE.LineBasicMaterial({color:0x263036,transparent:true,opacity:.54,depthWrite:false}));skidMesh.frustumCulled=false;scene.add(skidMesh);
let skidIndex=0,skidCount=0,skidPrev=null,skidTime=0;
const wheelPoint=new THREE.Vector3();
function roadY(p,x,z){return p.y-p.grade*((x-p.x)*Math.sin(p.heading)-(z-p.z)*Math.cos(p.heading));}
function updateSkid(p,dt,enabled){
 if(!enabled||paused||Math.abs(player.slip)<.28||player.speed<5){skidPrev=null;return;}
 skidTime+=dt;if(skidTime<.045)return;skidTime=0;
 const pts=[-.15,.15].map(x=>{boardRoot.localToWorld(wheelPoint.set(x,0,.36));return [wheelPoint.x,roadY(p,wheelPoint.x,wheelPoint.z)+.015,wheelPoint.z];});
 if(skidPrev){for(let i=0;i<2;i++){const o=skidIndex*6;skidPositions.set([...skidPrev[i],...pts[i]],o);skidIndex=(skidIndex+1)%skidN;skidCount=Math.min(skidN,skidCount+1);}skidGeo.attributes.position.needsUpdate=true;skidGeo.setDrawRange(0,skidCount*2);}
 skidPrev=pts;
}
const slopeQ=new THREE.Quaternion(),steerQ=new THREE.Quaternion(),rollQ=new THREE.Quaternion(),axisY=new THREE.Vector3(0,1,0),axisZ=new THREE.Vector3(0,0,1),slopeEuler=new THREE.Euler(0,0,0,'YXZ');
function show(dt,input){const p=sample(player.s),nx=Math.cos(p.heading),nz=Math.sin(p.heading),x=p.x+nx*player.lateral,z=p.z+nz*player.lateral,y=p.y+.025;
const free=cfg.mode==='freestyle';visualSlide=mix(visualSlide,free?player.slip:player.slide*player.slideSign,1-Math.exp(-dt*8));lean=mix(lean,-input.steer*(free?.38:.21),1-Math.exp(-dt*7));
boardRoot.position.set(x,y,z);boardRoot.rotation.order='YXZ';boardRoot.rotation.set(-Math.atan(p.grade),-player.yaw-visualSlide*.84,lean*.55);riderRoot.rotation.set(0,Math.PI/2,0);
if(free){slopeQ.setFromEuler(slopeEuler.set(-Math.atan(p.grade),-p.heading,0));steerQ.setFromAxisAngle(axisY,-wrap(player.boardYaw-p.heading));rollQ.setFromAxisAngle(axisZ,lean*(1-player.slide)*.40);boardRoot.quaternion.copy(slopeQ).multiply(steerQ).multiply(rollQ);}
sun.position.set(x-11,y+20,z+6);sun.target.position.set(x,y,z);sun.target.updateMatrixWorld();
shadow.position.set(x,p.y+.035,z);shadow.visible=!free;sun.castShadow=free;
showRoadwork(player,escape);
if(rivalRoot){const rs=player.s-escape.gap,visible=escape.enabled&&rs>=0&&escape.gap<19;rivalRoot.visible=visible;
 if(visible){const r=sample(rs),lat=clamp(player.lateral*.25+(player.lateral>.2?-1.15:1.15),-2.7,2.7);
  rivalRoot.position.set(r.x+Math.cos(r.heading)*lat,r.y+.025,r.z+Math.sin(r.heading)*lat);rivalRoot.rotation.order='YXZ';rivalRoot.rotation.set(-Math.atan(r.grade),-r.heading,0);
 }}
const chaseHud=$('chaseHud');chaseHud.hidden=!escape.enabled;
if(escape.enabled){const g=escape.gap;chaseHud.dataset.danger=g<8?'high':g<18?'medium':'low';$('gap').textContent=Math.round(g)+'m';$('gapFill').style.width=clamp(g/maxGap*100,0,100)+'%';$('chaseLabel').textContent=g<8?'RIVAL CLOSE':g<18?'RIVAL GAINING':'RIVAL BEHIND';}
$('obstacleHits').textContent=escape.obstacleHits;

const target=[1,0,0,0];if(input.tuck&&!input.slide){target[0]=0;target[1]=1;}if(player.slide>.02){const v=clamp(player.slide*(free?1.65:1.25),0,1);target[0]=1-v;target[1]=0;if(free){const side=clamp(.5+visualSlide/.9,0,1);target[2]=v*side;target[3]=v*(1-side);}else target[player.slideSign>0?2:3]=v;}
for(let i=0;i<4;i++)poseMix[i]=mix(poseMix[i],target[i],1-Math.exp(-dt*9));
if(poses.length===4){for(let i=0;i<poseBones.length;i++){const b=poseBones[i];tmpP.set(0,0,0);tmpS.set(0,0,0);tmpQ.copy(poses[0][i].q);let w=poseMix[0];for(let j=0;j<4;j++){const pose=poses[j][i],v=poseMix[j];tmpP.addScaledVector(pose.p,v);tmpS.addScaledVector(pose.s,v);if(j&&v>0){tmpQ.slerp(pose.q,v/(w+v));w+=v;}}b.position.copy(tmpP);b.quaternion.copy(tmpQ);b.scale.copy(tmpS);}}
if(free&&poses.length===4){
 const weight=clamp((player.slide-.15)*1.7,0,1)*clamp(Math.abs(visualSlide)/.55,0,1);poseSolver.deepenPose(weight);
 poseSolver.plantGlove(p,clamp(player.slide*1.35,0,1)*clamp(Math.abs(visualSlide)/.55,0,1));
}else poseSolver.reset();
updateSkid(p,dt,free);
if(fallback)fallback.scale.y=1-player.slide*.45-(input.tuck?.25:0);
sparks.visible=(free?poseSolver.handContact:player.slide>.55)&&player.speed>6&&!paused;if(sparks.visible){if(free)sparks.position.copy(poseSolver.contact);else sparks.position.set(x+nx*player.slideSign*.48,p.y+.10,z+nz*player.slideSign*.48);for(let i=0;i<sparkN;i++){let l=rand()*1.8; sparkPos[i*3]=-Math.sin(player.yaw)*l+(rand()-.5)*.35;sparkPos[i*3+1]=rand()*.16;sparkPos[i*3+2]=Math.cos(player.yaw)*l+(rand()-.5)*.35;}sparksGeo.attributes.position.needsUpdate=true;}
const camYaw=player.yaw,camDist=cfg.cameraDistance*(free?1.06:1),camHeight=cfg.cameraHeight*(free?.90:1);
nextCam.set(x-Math.sin(camYaw)*camDist,y+camHeight,z+Math.cos(camYaw)*camDist);const ahead=sample(player.s+Math.max(12,player.speed*.7));look.set(mix(x+Math.sin(camYaw)*12,ahead.x,free?.26:.65),free?mix(y+1.05,ahead.y+1.5,.5):ahead.y+1.85,mix(z-Math.cos(camYaw)*12,ahead.z,free?.26:.65));
if(!camInit){camera.position.copy(nextCam);lookSmooth.copy(look);camInit=true;}else{camera.position.lerp(nextCam,1-Math.exp(-dt*(free?5:7)));lookSmooth.lerp(look,1-Math.exp(-dt*(free?3.8:5)));}
if(player.impact>0&&!paused)camera.position.x+=Math.sin(player.time*75)*cfg.shake*player.impact*.18;
camera.lookAt(lookSmooth);camera.rotateZ(lean*(free?.30:.20));camera.fov=mix(camera.fov,cfg.fov+clamp(player.speed/30,0,1)*(free?15:11),1-Math.exp(-dt*3));camera.updateProjectionMatrix();
$('speed').textContent=Math.round(player.speed*3.6);$('timer').textContent=player.time.toFixed(2);$('mode').textContent=free?'FREE':cfg.mode==='auto'?'AUTO':cfg.mode==='manual'?'MANUAL':'PROGRESS';$('crashes').textContent=player.crashes;$('progressFill').style.width=player.s/length*100+'%';
let upcomingK=0;for(let d=0;d<=Math.max(12,player.speed*1.35);d+=4)upcomingK=Math.max(upcomingK,Math.abs(sample(player.s+d).k));const needsSlide=upcomingK*player.speed*player.speed>cfg.gripLimit*(input.tuck?.86:1)*1.1;
const advice=drawGuide(player,input);hint.dataset.guide=advice?advice.status:'off';
if(player.impact>0){hint.textContent=player.impactKind==='obstacle'?'OBSTACLE HIT · GO!':'BARRIER · GO!';hint.dataset.guide='red';}
else if(advice){hint.textContent=advice.action+(advice.status!=='green'?' · '+Math.round(advice.target*3.6)+' KM/H':'');}
else hint.textContent=player.slide>.55?'HAND-DOWN SLIDE':player.slide>.15?'SLIDING':needsSlide?'TIGHT TURN · SLIDE':player.understeer>.35&&Math.abs(input.steer)>.5&&upcomingK>.006?'GRIP LIMIT · SLIDE':input.tuck?'TUCK':'';
$('speedFX').style.opacity=free&&!paused?String(clamp((player.speed-12)/15,0,1)*.42):'0';renderer.render(scene,camera);}
function finishRun(){
 paused=true;clearControls();const caught=escape.caught,escaped=player.finished&&!caught;
 $('finishTitle').textContent=caught?'CAUGHT BY THE RIVAL':escape.enabled?'YOU ESCAPED':'PRACTICE COMPLETE';
 $('finishTime').textContent=caught?Math.round(player.s)+' m':player.time.toFixed(2)+' s';
 if(escape.enabled){bestDistance=Math.max(bestDistance,Math.round(player.s));try{localStorage.setItem('downhill-best-distance-v014',bestDistance);}catch{}
  if(escaped&&player.time<best){best=player.time;try{localStorage.setItem('downhill-best-escape-v014',best);}catch{}}
 } 
 $('finishStats').textContent=(caught?'Furthest escape: '+bestDistance+' m · ':escaped&&escape.enabled?'Best escape: '+best.toFixed(2)+' s · ':'')+player.crashes+' barrier hits · '+escape.obstacleHits+' obstacle hits';
 $('again').textContent=caught?'TRY AGAIN':'RIDE AGAIN';$('finish').hidden=false;
 if(caught&&cfg.vibration)navigator.vibrate?.([100,50,120]);
}
function loop(now){
 requestAnimationFrame(loop);const dt=Math.min(.075,Math.max(.001,(now-lastTime)/1000));lastTime=now;const input=getInput();
 if(!paused&&!player.finished&&!escape.caught){
  syncGuide();accumulator+=dt;
  while(accumulator>=1/60&&!player.finished&&!escape.caught){const prev=player.s,lat=player.lateral;tick(player,input,cfg,1/60);advanceEscape(escape,player,prev,lat,guideTarget(guidePlan,player.s),1/60);accumulator-=1/60;}
  if(player.slide>.58&&!lastSlideFeedback){lastSlideFeedback=true;if(cfg.vibration)navigator.vibrate?.(25);}if(player.slide<.3)lastSlideFeedback=false;
  if(player.crashes!==lastHit||escape.obstacleHits!==lastObstacles){lastHit=player.crashes;lastObstacles=escape.obstacleHits;if(cfg.vibration)navigator.vibrate?.(70);}
  if(player.finished||escape.caught)finishRun();
 }
 show(dt,input);
}
loadRider();requestAnimationFrame(loop);
