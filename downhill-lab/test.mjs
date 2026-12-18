import assert from 'node:assert/strict';
import {defaults,newRun,tick,sample,length,roadWidth} from './physics.mjs';
function run(mode,slide,steer=0,seconds=2){let p=newRun();p.speed=22;p.s=30;for(let i=0;i<seconds*60;i++)tick(p,{steer,slide,tuck:false},{...defaults,mode},1/60);return p;}
for(const m of ['auto','manual','progressive']){let brake=run(m,true),coast=run(m,false);assert(brake.speed<coast.speed,m);assert(Number.isFinite(brake.s));}
assert(run('manual',true,.8,.4).slide>run('manual',true,0,.4).slide);
assert(run('progressive',true,0,1).slide>run('progressive',true,0,.2).slide);
let p=newRun(),prev=0;for(let i=0;i<120*60&&!p.finished;i++){const a=sample(p.s),preview=sample(p.s+15);let headingError=Math.atan2(Math.sin(preview.heading-p.yaw),Math.cos(preview.heading-p.yaw));tick(p,{steer:Math.max(-1,Math.min(1,headingError*2-p.lateral*.20)),slide:Math.abs(a.k)>.022,tuck:true},defaults,1/60);assert(Number.isFinite(p.yaw));assert(p.s>=prev);assert(Math.abs(p.lateral)<=roadWidth/2);prev=p.s;}console.log('Course autopilot:',p.time.toFixed(1),p.s.toFixed(1),'m,',p.crashes,'hits');assert(p.finished);
console.log('All braking and course tests passed.');
// At speed, the same full steering command cannot turn as sharply as at low speed,
// and an engaged slide gives a larger turn budget.
function oneTurn(speed,slide){const p=newRun();p.s=30;p.speed=speed;p.slide=slide?.8:0;tick(p,{steer:1,slide,tuck:false},defaults,1/60);return Math.abs(p.yaw);}
assert(oneTurn(25,false)<oneTurn(9,false)*.5,'High-speed turn budget must be smaller');
assert(oneTurn(25,true)>oneTurn(25,false)*1.4,'Sliding must give meaningful extra cornering authority');
function pilot(allowSlide,mode){const p=newRun();let used=0;
 for(let i=0;i<180*60&&!p.finished;i++){
  const preview=sample(p.s+Math.max(8,p.speed*.65)),h=wrapAngle(preview.heading-p.yaw);let k=0;
  for(let d=0;d<=p.speed*1.4;d+=3)k=Math.max(k,Math.abs(sample(p.s+d).k));
  const safe=Math.sqrt(defaults.gripLimit/Math.max(k,.0001)),slide=allowSlide&&k>.009&&p.speed>safe*1.03&&p.speed>8,steer=Math.max(-1,Math.min(1,h*3.3-p.lateral*.19));
  tick(p,{steer,slide,tuck:!slide},{...defaults,mode},1/60);if(slide)used+=1/60;
 }assert(p.finished);return {time:p.time,hits:p.crashes,slide:used};}
function wrapAngle(a){return Math.atan2(Math.sin(a),Math.cos(a));}
const noSlide=pilot(false,'auto');console.log('Steering only:',noSlide);
for(const mode of ['auto','manual','progressive']){const result=pilot(true,mode);console.log(mode,result);assert(result.hits<noSlide.hits,mode+' must reduce hits');assert(result.time<noSlide.time,mode+' must improve time');assert(result.slide>0);}
console.log('Traction and slide-use regression tests passed.');
