import assert from 'node:assert/strict';
import {defaults,newRun,tick,sample,length,roadWidth,turns,track} from './physics.mjs';
function run(mode,slide,steer=0,seconds=2){let p=newRun();p.speed=22;p.s=30;for(let i=0;i<seconds*60;i++)tick(p,{steer,slide,tuck:false},{...defaults,mode},1/60);return p;}
for(const m of ['auto','manual','progressive','freestyle']){let brake=run(m,true),coast=run(m,false);assert(brake.speed<coast.speed,m);assert(Number.isFinite(brake.s));}
assert(run('manual',true,.8,.4).slide>run('manual',true,0,.4).slide);
assert(run('progressive',true,0,1).slide>run('progressive',true,0,.2).slide);
let p=newRun(),prev=0;for(let i=0;i<240*60&&!p.finished;i++){const a=sample(p.s),preview=sample(p.s+15);let headingError=Math.atan2(Math.sin(preview.heading-p.yaw),Math.cos(preview.heading-p.yaw));tick(p,{steer:Math.max(-1,Math.min(1,headingError*2-p.lateral*.20)),slide:Math.abs(a.k)>.022,tuck:true},defaults,1/60);assert(Number.isFinite(p.yaw));assert(p.s>=prev);assert(Math.abs(p.lateral)<=roadWidth/2);prev=p.s;}console.log('Course autopilot:',p.time.toFixed(1),p.s.toFixed(1),'m,',p.crashes,'hits');assert(p.finished);
console.log('All braking and course tests passed.');
// At speed, the same full steering command cannot turn as sharply as at low speed,
// and an engaged slide gives a larger turn budget.
function oneTurn(speed,slide){const p=newRun();p.s=30;p.speed=speed;p.slide=slide?.8:0;tick(p,{steer:1,slide,tuck:false},defaults,1/60);return Math.abs(p.yaw);}
assert(oneTurn(25,false)<oneTurn(9,false)*.5,'High-speed turn budget must be smaller');
assert(oneTurn(25,true)>oneTurn(25,false)*1.4,'Sliding must give meaningful extra cornering authority');
function pilot(allowSlide,mode){const p=newRun();let used=0;
 for(let i=0;i<240*60&&!p.finished;i++){
  const preview=sample(p.s+Math.max(8,p.speed*.65)),h=wrapAngle(preview.heading-p.yaw);let k=0;
  for(let d=0;d<=p.speed*1.4;d+=3)k=Math.max(k,Math.abs(sample(p.s+d).k));
  const safe=Math.sqrt(defaults.gripLimit/Math.max(k,.0001)),slide=allowSlide&&k>.009&&p.speed>safe*1.03&&p.speed>8,steer=Math.max(-1,Math.min(1,h*3.3-p.lateral*.19));
  tick(p,{steer,slide,tuck:!slide},{...defaults,mode},1/60);if(slide)used+=1/60;
 }assert(p.finished);return {time:p.time,hits:p.crashes,slide:used};}
function wrapAngle(a){return Math.atan2(Math.sin(a),Math.cos(a));}
const noSlide=pilot(false,'auto');console.log('Steering only:',noSlide);
for(const mode of ['auto','manual','progressive']){const result=pilot(true,mode);console.log(mode,result);assert(result.hits<noSlide.hits,mode+' must reduce hits');assert(result.time<noSlide.time,mode+' must improve time');assert(result.slide>0);}
console.log('Traction and slide-use regression tests passed.');
// A tuned anticipatory controller verifies the new route can be driven
// without unavoidable barrier hits in each of the three braking modes.
function cleanPilot(mode){const p=newRun(),lookahead=mode==='manual'?2:1.4;
 for(let i=0;i<200*60&&!p.finished;i++){
  const r=sample(p.s),future=sample(p.s+.3*p.speed);let safe=99;
  for(let d=0;d<=Math.max(15,p.speed*lookahead);d+=2){const k=Math.abs(sample(p.s+d).k);if(k>.002){const v=Math.sqrt(defaults.gripLimit*1.15/k);safe=Math.min(safe,Math.sqrt(v*v+5*d));}}
  const slide=p.speed>safe&&p.speed>5,tuck=!slide&&safe>p.speed*1.2;
  const turnRate=defaults.steer*(1-.22*Math.max(0,Math.min(1,p.speed/(defaults.maxSpeed/3.6))))*(tuck?.78:1)*(1+(defaults.slideTurn-1)*p.slide);
  const desired=future.k*p.speed*1.2+wrapAngle(r.heading-p.yaw)*3-p.lateral*.12;
  tick(p,{steer:Math.max(-1,Math.min(1,desired/turnRate)),slide,tuck},{...defaults,mode},1/60);
 }
 console.log('Clean line',mode,p.time.toFixed(2),'s;',p.crashes,'hits');assert(p.finished&&p.crashes===0,mode+' must offer a collision-free line');
}
for(const mode of ['auto','manual','progressive'])cleanPilot(mode);

assert.equal(turns.length,17);assert.equal(turns.filter(t=>Math.abs(t[2])>=2.7).length,8);assert(Math.max(...track.map(p=>Math.abs(p.k)))<1/14,'terrain shoulder should not exceed inside corner radius');
for(let i=0;i<track.length;i++)for(let j=i+20;j<track.length;j++)assert(Math.hypot(track[i].x-track[j].x,track[i].z-track[j].z)>28,'non-adjacent course portions must leave room for both shoulders');
console.log('Technical route geometry and clean lines validated.');
const {guidePoints,buildGuide,guideTarget,guideColor,guideAdvice}=await import('./guide.mjs');
assert.equal(defaults.racingLine,true);
for(const p of guidePoints)assert(Math.abs(p.lateral)+.2<roadWidth/2&&Number.isFinite(p.curve));
const plan=buildGuide(defaults);
assert(guideTarget(plan,225)<guideTarget(plan,180));
assert.equal(guideColor(plan,225,25),'red');
assert.equal(guideColor(plan,225,5),'green');
assert.equal(guideAdvice(plan,26,24).action,'SLIDE NOW');
assert.equal(guideAdvice(plan,26,8,true).action,'RELEASE SLIDE · CARVE');
assert.equal(guideColor(plan,225,guideTarget(plan,225)*.95),'amber');
// A repeatable assisted driver uses exactly the displayed guide's braking
// instruction, not omniscient corner braking. Each mode can follow the guide
// without hits with controlled steering.
for(const mode of ['auto','manual','progressive','freestyle']){
 const cfg={...defaults,mode},g=buildGuide(cfg);let p=newRun(),holding=false;
 for(let i=0;i<240*60&&!p.finished;i++){
  const r=sample(p.s),future=sample(p.s+.3*p.speed),advice=guideAdvice(g,p.s,p.speed,holding);
  if(advice.status==='red')holding=true;else if(advice.status==='green'&&p.speed<advice.target*.92)holding=false;
  const tuck=!holding&&advice.action.includes('TUCK'),offset=guidePoints[Math.min(guidePoints.length-1,Math.round((p.s+3)/2))].lateral;
  const tr=cfg.steer*(1-.22*Math.max(0,Math.min(1,p.speed/(cfg.maxSpeed/3.6))))*(tuck?.78:1)*(1+(cfg.slideTurn-1)*p.slide);
  const desired=future.k*p.speed*1.15+wrapAngle(r.heading-p.yaw)*3-(p.lateral-offset)*.25;
  tick(p,{steer:Math.max(-1,Math.min(1,desired/tr)),slide:holding,tuck},cfg,1/60);
 }
 console.log('Training line',mode,p.time.toFixed(1),'s;',p.crashes,'hits');assert(p.finished&&p.crashes===0);
}
console.log('Racing line geometry, speed colors, and coach regression tests passed.');
const {obstacles,newEscape,advanceEscape,obstacleContact,catchGap,maxGap}=await import('./escape.mjs');
assert.equal(obstacles.length,15);assert(defaults.escapeMode);
for(const o of obstacles){const point=guidePoints[Math.round(o.s/2)];assert(Math.abs(point.lateral-o.lateral)>o.halfWidth+.5,'guide must not aim into obstacle');}
const o=obstacles[0],hitPlayer=newRun(),hitRun=newEscape();
hitPlayer.s=o.s+1;hitPlayer.lateral=o.lateral;hitPlayer.speed=24;
const hit=advanceEscape(hitRun,hitPlayer,o.s-1,o.lateral,20,1/60);
assert(hit&&hit.id===o.id);assert(hitPlayer.speed<16);assert(hitRun.gap<16);assert.equal(hitRun.obstacleHits,1);
assert.equal(obstacleContact(hitRun,hitPlayer,o.s-1,o.lateral),null,'hit props cannot repeatedly penalize');
const dodge=newRun(),dodged=newEscape();dodge.s=o.s+1;dodge.lateral=-1.5;dodge.speed=24;
assert.equal(obstacleContact(dodged,dodge,o.s-1,-1.5),null);
let pSlow=newRun(),slowRun=newEscape();for(let i=0;i<15*60&&!slowRun.caught;i++){const prev=pSlow.s,lat=pSlow.lateral;tick(pSlow,{steer:0,slide:true,tuck:false},defaults,1/60);advanceEscape(slowRun,pSlow,prev,lat,guideTarget(plan,pSlow.s),1/60);}
assert(slowRun.caught&&slowRun.gap===catchGap,'maintaining a slow slide should eventually be caught');
const practiceRun=newEscape(false),practiceP=newRun();practiceP.s=o.s+1;practiceP.lateral=o.lateral;practiceP.speed=24;
advanceEscape(practiceRun,practiceP,o.s-1,o.lateral,20,1/60);assert(practiceRun.obstacleHits===1&&!practiceRun.caught&&practiceRun.gap===25);
for(const mode of ['auto','manual','progressive','freestyle']){
 const cfg={...defaults,mode},g=buildGuide(cfg);let p=newRun(),holding=false,run=newEscape(),minGap=run.gap;
 for(let i=0;i<240*60&&!p.finished&&!run.caught;i++){
  const r=sample(p.s),future=sample(p.s+.3*p.speed),advice=guideAdvice(g,p.s,p.speed,holding);
  if(advice.status==='red')holding=true;else if(advice.status==='green'&&p.speed<advice.target*.92)holding=false;
  const tuck=!holding&&advice.action.includes('TUCK'),offset=guidePoints[Math.min(guidePoints.length-1,Math.round((p.s+3)/2))].lateral;
  const tr=cfg.steer*(1-.22*Math.max(0,Math.min(1,p.speed/(cfg.maxSpeed/3.6))))*(tuck?.78:1)*(1+(cfg.slideTurn-1)*p.slide);
  const desired=future.k*p.speed*1.15+wrapAngle(r.heading-p.yaw)*3-(p.lateral-offset)*.25,prev=p.s,lat=p.lateral;
  tick(p,{steer:Math.max(-1,Math.min(1,desired/tr)),slide:holding,tuck},cfg,1/60);
  advanceEscape(run,p,prev,lat,guideTarget(g,p.s),1/60);
  minGap=Math.min(minGap,run.gap);assert(run.gap<=maxGap);
 }
 console.log('Escape',mode,p.time.toFixed(1),'s; barriers',p.crashes,'obstacles',run.obstacleHits,'minimum gap',minGap.toFixed(1));assert(p.finished&&!run.caught&&p.crashes===0&&run.obstacleHits===0);
}
console.log('Escape, obstacle avoidance and capture regression tests passed.');


// New mode: deck orientation is independent of momentum, can reverse
// on a straight, and smoothly converges back to the travel heading.
const freeCfg={...defaults,mode:'freestyle'},freeride=newRun();
freeride.speed=16;freeride.s=4;
for(let i=0;i<25;i++)tick(freeride,{slide:true,steer:.75},freeCfg,1/60);
assert(freeride.slip>.7);
assert(Math.abs(wrapAngle(freeride.boardYaw-freeride.yaw)-freeride.slip)<1e-6);
assert(Math.abs(freeride.yaw)<Math.abs(freeride.slip)*.6,'the board swings without instantly redirecting momentum');
const initialSlip=freeride.slip;
tick(freeride,{slide:true,steer:-.75},freeCfg,1/60);
assert(freeride.slip>0&&freeride.slip<initialSlip,'reversal must be gradual');
for(let i=0;i<28;i++)tick(freeride,{slide:true,steer:-.75},freeCfg,1/60);
assert(freeride.slip<-.6,'opposite slide possible without releasing');
const reverseSlip=freeride.slip;
tick(freeride,{slide:false,steer:0},freeCfg,1/60);
assert(freeride.slip<-.3&&freeride.slip>reverseSlip,'release must retain short traction recovery');
for(let i=0;i<75;i++)tick(freeride,{slide:false,steer:0},freeCfg,1/60);
assert(Math.abs(freeride.slip)<.02);
assert(Math.abs(wrapAngle(freeride.boardYaw-freeride.yaw))<.02);
console.log('Freestyle momentum, continuous slide reversal, and traction recovery validated.');
