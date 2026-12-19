import * as THREE from 'three';
import {clamp,mix} from './physics.mjs';

// Runtime pose correction isolated from rendering for skeletal regression tests.
export function createPoseSolver(rig,boardRoot){
const ikA=new THREE.Vector3(),ikB=new THREE.Vector3(),ikC=new THREE.Vector3(),ikD=new THREE.Vector3(),ikTarget=new THREE.Vector3(),ikQ=new THREE.Quaternion(),ikParent=new THREE.Quaternion(),ikWorld=new THREE.Quaternion();
const contact=new THREE.Vector3(),fingerGoal=new THREE.Vector3(),wristWorld=new THREE.Vector3();let handContact=false,contactSide='';
const ankleEnds={},ankleGoals={L:new THREE.Vector3(),R:new THREE.Vector3()};
const bodyPos=new THREE.Vector3(),wristPos=new THREE.Vector3(),bodyAxis=new THREE.Vector3(),bodyLocal=new THREE.Vector3(),down=new THREE.Vector3(0,1,0);
function deepenPose(weight){
 const body=bone('Body'),left=bone('Wrist.L'),right=bone('Wrist.R');if(!body||!left||!right||weight<.01)return;
 boardRoot.updateMatrixWorld(true);
 for(const side of ['L','R']){
  const lower=bone('LowerLeg.'+side);if(!lower)continue;
  if(!ankleEnds[side]){const endpoint=new THREE.Object3D();endpoint.position.y=.433;lower.add(endpoint);ankleEnds[side]=endpoint;}
  ankleEnds[side].getWorldPosition(ankleGoals[side]);
 }
 body.getWorldPosition(bodyPos);left.getWorldPosition(ikA);right.getWorldPosition(ikB);
 const side=ikA.y<ikB.y?'L':'R';contactSide=side;
 bone('Wrist.'+side).getWorldPosition(wristPos);bodyAxis.copy(wristPos).sub(bodyPos);bodyAxis.y=0;bodyAxis.normalize();bodyAxis.crossVectors(down,bodyAxis).normalize();
 // Hips drop almost to the deck; torso leans sideways toward the puck.
 // Feet are independent bones in the supplied rig. Re-fit leg chains to
 // their original ankles after lowering and tilting the pelvis.
 bodyPos.y-=.29*weight;bodyLocal.copy(bodyPos);body.parent.worldToLocal(bodyLocal);body.position.copy(bodyLocal);
 body.getWorldQuaternion(ikWorld);ikQ.setFromAxisAngle(bodyAxis,1.0*weight);ikWorld.premultiply(ikQ);body.parent.getWorldQuaternion(ikParent).invert();body.quaternion.copy(ikWorld.premultiply(ikParent));body.updateMatrixWorld(true);
 for(const side of ['L','R']){const upper=bone('UpperLeg.'+side),lower=bone('LowerLeg.'+side),end=ankleEnds[side];if(!end||!upper||!lower)continue;
  for(let j=0;j<9;j++){aimEndpoint(lower,end,ankleGoals[side],.88);aimEndpoint(upper,end,ankleGoals[side],.88);}
 }
}
function bone(name){return rig[name.toLowerCase().replace(/[^a-z0-9]/g,'')];}
function aimEndpoint(joint,end,target,amount=1){
 joint.getWorldPosition(ikA);end.getWorldPosition(ikB);ikB.sub(ikA).normalize();ikC.copy(target).sub(ikA).normalize();
 if(ikB.lengthSq()<.1||ikC.lengthSq()<.1)return;
 ikQ.setFromUnitVectors(ikB,ikC);joint.getWorldQuaternion(ikWorld);ikWorld.premultiply(ikQ);joint.parent.getWorldQuaternion(ikParent).invert();ikWorld.premultiply(ikParent);
 joint.quaternion.slerp(ikWorld,amount);joint.updateMatrixWorld(true);
}
function roadY(p,x,z){return p.y-p.grade*((x-p.x)*Math.sin(p.heading)-(z-p.z)*Math.cos(p.heading));}
function plantGlove(p,weight){
 handContact=false;if(weight<.32)return;
 boardRoot.updateMatrixWorld(true);
 // The sampled slide pose places the appropriate arm down. Use the lower
 // wrist (rather than assuming the model's left/right facing convention).
 const left=bone('Wrist.L'),right=bone('Wrist.R');if(!left||!right)return;
 left.getWorldPosition(ikA);right.getWorldPosition(ikB);
 if(!contactSide)contactSide=ikA.y<ikB.y?'L':'R';
 const side=contactSide||(ikA.y<ikB.y?'L':'R'),wrist=bone('Wrist.'+side),upper=bone('UpperArm.'+side),lower=bone('LowerArm.'+side);if(!wrist||!upper||!lower)return;
 wrist.getWorldPosition(ikTarget);const floor=roadY(p,ikTarget.x,ikTarget.z);
 ikTarget.y=mix(ikTarget.y,floor+.075,clamp((weight-.32)/.43,0,1));
 for(let i=0;i<4;i++){aimEndpoint(lower,wrist,ikTarget,.85);aimEndpoint(upper,wrist,ikTarget,.85);}
 // Rotate the gloved hand along the pavement rather than stabbing the fingers through it.
 const palm=bone('Middle2.'+side),tip=bone('Middle4.'+side);
 if(tip&&palm){wrist.getWorldPosition(wristWorld);fingerGoal.copy(wristWorld).sub(boardRoot.position);
  fingerGoal.y=0;if(fingerGoal.lengthSq()<.001)fingerGoal.set(1,0,0);
  fingerGoal.normalize().multiplyScalar(.21).add(wristWorld);fingerGoal.y=roadY(p,fingerGoal.x,fingerGoal.z)+.035;
  aimEndpoint(wrist,tip,fingerGoal,clamp((weight-.40)/.4,0,1));
  palm.getWorldPosition(contact);
 }else wrist.getWorldPosition(contact);
 const ground=roadY(p,contact.x,contact.z);handContact=Math.abs(contact.y-ground)<.10&&weight>.5;
 if(handContact)contact.y=ground+.035;
}

return {deepenPose,plantGlove,contact,get handContact(){return handContact},get contactSide(){return contactSide},reset(){handContact=false;contactSide='';}};
}
