import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const data=gunzipSync(readFileSync('assets/rider.glb.gz'));
const gltf=await new Promise((res,rej)=>new GLTFLoader().parse(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'',res,rej));
const boardRoot=new THREE.Group(),riderRoot=new THREE.Group(),rig={};boardRoot.add(riderRoot);riderRoot.add(gltf.scene);riderRoot.position.y=.18;riderRoot.rotation.y=Math.PI/2;
let poseBones=[],poses=[];gltf.scene.traverse(o=>{if(o.isBone){poseBones.push(o);rig[o.name.replace(/[^a-zA-Z0-9]/g,'').toLowerCase()]=o;}});
const clip=gltf.animations[0],mixer=new THREE.AnimationMixer(gltf.scene),action=mixer.clipAction(clip);action.setLoop(THREE.LoopOnce);action.clampWhenFinished=true;action.play();
for(const t of [1/30,31/30,61/30,91/30]){mixer.setTime(Math.min(t,clip.duration-.0001));poses.push(poseBones.map(b=>({p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()})));}mixer.stopAllAction();

import assert from 'node:assert/strict';
import {createPoseSolver} from './rider-pose.mjs';
const solver=createPoseSolver(rig,boardRoot);
const bone=name=>rig[name.toLowerCase().replace(/[^a-z0-9]/g,'')];
const world=b=>b.getWorldPosition(new THREE.Vector3());
const goal=new THREE.Vector3(),point=new THREE.Vector3();
for(const grade of [0,.10,.18])for(const n of [2,3]){
 boardRoot.rotation.set(-Math.atan(grade),n===2?-.7:.7,0,'YXZ');
 for(let i=0;i<poseBones.length;i++){const b=poseBones[i],p=poses[n][i];b.position.copy(p.p);b.quaternion.copy(p.q);b.scale.copy(p.s);}
 boardRoot.updateMatrixWorld(true);
 const ankles=['L','R'].map(side=>bone('LowerLeg.'+side).localToWorld(new THREE.Vector3(0,.433,0)));
 solver.reset();solver.deepenPose(1);solver.plantGlove({x:0,z:0,y:0,grade,heading:0},1);
 const wrist=world(bone('Middle2.'+solver.contactSide)),tip=world(bone('Middle4.'+solver.contactSide));
 const height=v=>v.y-grade*v.z;
 assert(solver.handContact,'slide pose must reach road');
 assert(Math.abs(height(wrist))<.10,'palm close to road');
 assert(height(tip)>-.055,'fingers must not excessively penetrate road');
 for(let i=0;i<2;i++)assert(bone('LowerLeg.'+['L','R'][i]).localToWorld(new THREE.Vector3(0,.433,0)).distanceTo(ankles[i])<.02,'ankles remain planted');
 console.log('Rig pose',n,'grade',grade,'palm',height(wrist).toFixed(3),'tip',height(tip).toFixed(3));
}
console.log('Hand-contact and deck alignment tests passed.');
