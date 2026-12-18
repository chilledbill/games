import assert from 'node:assert/strict';
import {defaults,newRun,tick,sample,length,roadWidth} from './physics.mjs';
function run(mode,slide,steer=0,seconds=2){let p=newRun();p.speed=22;p.s=30;for(let i=0;i<seconds*60;i++)tick(p,{steer,slide,tuck:false},{...defaults,mode},1/60);return p;}
for(const m of ['auto','manual','progressive']){let brake=run(m,true),coast=run(m,false);assert(brake.speed<coast.speed,m);assert(Number.isFinite(brake.s));}
assert(run('manual',true,.8,.4).slide>run('manual',true,0,.4).slide);
assert(run('progressive',true,0,1).slide>run('progressive',true,0,.2).slide);
let p=newRun(),prev=0;for(let i=0;i<120*60&&!p.finished;i++){const a=sample(p.s),preview=sample(p.s+15);let headingError=Math.atan2(Math.sin(preview.heading-p.yaw),Math.cos(preview.heading-p.yaw));tick(p,{steer:Math.max(-1,Math.min(1,headingError*2-p.lateral*.20)),slide:Math.abs(a.k)>.022,tuck:true},defaults,1/60);assert(Number.isFinite(p.yaw));assert(p.s>=prev);assert(Math.abs(p.lateral)<=roadWidth/2);prev=p.s;}console.log('Course autopilot:',p.time.toFixed(1),p.s.toFixed(1),'m,',p.crashes,'hits');assert(p.finished);
console.log('All braking and course tests passed.');
