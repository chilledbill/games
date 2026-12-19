import {clamp,mix,track,turns,length,step} from './physics.mjs';
import {avoidObstacles} from './escape.mjs';

// This is a forgiving training line, not a mathematically optimized hot-lap line.
// Smoothly approach on the outside, clip the inside, then open the exit.
const anchors=[{s:0,lateral:0}];
for(let i=0;i<turns.length;i++){
 const [s,len,angle]=turns[i],sign=Math.sign(angle);
 const prev=turns[i-1],next=turns[i+1];
 const before=prev?s-prev[0]-prev[1]:s,after=next?next[0]-s-len:length-s-len;
 // Keep linked turns near the center at their shared transition to avoid
 // abrupt cross-road steering commands on a short straight.
 anchors.push({s,lateral:-sign*1.35*clamp(before/30,.28,1)},
 {s:s+len*.5,lateral:sign*1.35},
 {s:s+len,lateral:-sign*1.35*clamp(after/30,.28,1)});
}
anchors.push({s:length,lateral:0});
function lineOffset(s){
 let i=0;while(i<anchors.length-2&&anchors[i+1].s<s)i++;
 const a=anchors[i],b=anchors[i+1];const t=clamp((s-a.s)/(b.s-a.s),0,1);
 return mix(a.lateral,b.lateral,t*t*(3-2*t));
}
export const guidePoints=track.map(p=>{const lateral=avoidObstacles(p.s,lineOffset(p.s));return {s:p.s,lateral,x:p.x+Math.cos(p.heading)*lateral,y:p.y,z:p.z+Math.sin(p.heading)*lateral,curve:Math.abs(p.k)};});
// Assess the actual drawn line rather than only the road's center radius.
for(let i=1;i<guidePoints.length-1;i++){
 const a=guidePoints[i-1],b=guidePoints[i],c=guidePoints[i+1];
 const ux=b.x-a.x,uz=b.z-a.z,vx=c.x-b.x,vz=c.z-b.z;
 const turn=Math.abs(Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz));
 b.curve=Math.max(b.curve*.85,turn/Math.max(.1,(Math.hypot(ux,uz)+Math.hypot(vx,vz))*.5));
}
export function buildGuide(cfg){
 const top=cfg.maxSpeed/3.6*1.08;
 // Manual light slides and progressive ramp-up are given more braking distance.
 const style=cfg.mode==='manual'?.68:cfg.mode==='progressive'?.88:cfg.mode==='freestyle'?.90:1;
 const decel=clamp((cfg.brake*.5-cfg.accel*.45)*style,.8,3.5);
 // The 84% grip budget deliberately leaves room for beginner steering errors.
 const speeds=guidePoints.map(p=>p.curve>.001?Math.min(top,Math.sqrt(cfg.gripLimit*.84/p.curve)):top);
 // Backward pass: never instruct full speed into an upcoming low-speed apex.
 for(let i=speeds.length-2;i>=0;i--){
  const a=guidePoints[i],b=guidePoints[i+1],d=Math.hypot(b.x-a.x,b.z-a.z);
  speeds[i]=Math.min(speeds[i],Math.sqrt(speeds[i+1]**2+2*decel*d));
 }
 return {speeds,top,decel,mode:cfg.mode};
}
export function guideTarget(plan,s){const v=clamp(s,0,length)/step,i=Math.min(plan.speeds.length-2,Math.floor(v));return mix(plan.speeds[i],plan.speeds[i+1],v-i);}
export function guideColor(plan,s,speed){
 const target=guideTarget(plan,s);
 // Straightaway speed caps are not braking zones.
 if(target>=plan.top*.995)return 'green';
 if(speed>target*1.035)return 'red';
 if(speed>target*.88)return 'amber';
 return 'green';
}
export function guideAdvice(plan,s,speed,holdingSlide=false){
 const lead=Math.max(3,speed*(plan.mode==='freestyle'?.55:plan.mode==='progressive'?.5:plan.mode==='manual'?.42:.3));
 const at=Math.min(length,s+lead),target=guideTarget(plan,at),status=guideColor(plan,at,speed);
 const bend=guidePoints[Math.min(guidePoints.length-1,Math.round(at/step))].curve>.007;
 if(holdingSlide&&speed<target*.92)return {status:'green',target,action:'RELEASE SLIDE · CARVE'};
 if(status==='red')return {status,target,action:holdingSlide?'KEEP SLIDING':'SLIDE NOW'};
 if(status==='amber')return {status,target,action:holdingSlide?'EASE OUT OF SLIDE':'LIFT TUCK · GET READY'};
 return {status,target,action:bend?'FOLLOW LINE · CARVE':'FOLLOW LINE · TUCK'};
}
