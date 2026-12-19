import {clamp,roadWidth} from './physics.mjs';

// Roadwork and debris are fixed for comparable playtests. Coordinates are
// distance along the road / lateral offset in meters; no full-width blockade.
const specs=[
 [30,2.25,'cones',-1],[160,.35,'barrier',1],[290,2.15,'cones',-1],
 [410,-2.15,'barrier',1],[494,2.2,'cones',-1],[565,.30,'barrier',1],
 [694,2.25,'cones',-1],[810,-2.25,'cones',1],[954,-2.2,'barrier',1],
 [1070,2.15,'cones',-1],[1187,-.20,'barrier',1],[1318,-2.15,'cones',1],
 [1442,.45,'barrier',-1],[1560,2.15,'cones',-1],[1648,2.1,'barrier',-1]
];
export const obstacles=specs.map(([s,lateral,type,pass],id)=>({id,s,lateral,type,pass,halfWidth:type==='barrier'?.85:.77,halfLength:type==='barrier'?.36:.58,slow:type==='barrier'?.49:.63}));
// Gently bend the teaching route toward the open lane wherever it would
// otherwise lead the rider through a roadwork prop.
export function avoidObstacles(s,lateral){
 let result=lateral;
 for(const o of obstacles){const d=Math.abs(s-o.s),range=31;if(d>=range)continue;
  const safe=o.lateral+o.pass*(o.halfWidth+1.05);
  const requires=o.pass*(o.lateral-lateral)>-(o.halfWidth+1.05);
  if(requires){const t=(1+Math.cos(Math.PI*d/range))*.5;result+= (clamp(safe,-2.65,2.65)-result)*t;}
 }
 return clamp(result,-roadWidth/2+1,roadWidth/2-1);
}
export const startGap=25,maxGap=28,catchGap=2.0;
export function newEscape(enabled=true){return {enabled,gap:startGap,rivalSpeed:7,caught:false,elapsed:0,obstacleHits:0,hits:new Set(),hitTimes:new Map(),lastBarrier:0,lastObstacle:-1};}
// Swept road-coordinate collision: even a fast 60Hz step cannot tunnel
// through a cone. Contact is forgiving; touching a prop slows, not kills.
export function obstacleContact(run,p,prevS,prevLateral){
 let hit=null;
 for(const o of obstacles){
  if(run.hits.has(o.id)||p.s<o.s-o.halfLength-.4||prevS>o.s+o.halfLength+.4)continue;
  const t=clamp((o.s-prevS)/Math.max(.001,p.s-prevS),0,1),x=prevLateral+(p.lateral-prevLateral)*t;
  if(Math.abs(x-o.lateral)>o.halfWidth+.23)continue;
  run.hits.add(o.id);run.hitTimes.set(o.id,run.elapsed);run.obstacleHits++;run.lastObstacle=o.id;
  p.speed=Math.max(3,p.speed*o.slow);p.impact=.7;p.impactKind='obstacle';hit=o;
 }
 return hit;
}
// Fair arcade pursuit rather than physically simulating another full skater.
// The rival's pace adapts to the safe course speed, so proper braking is
// allowed; persistent slow riding and collisions reduce the escape gap.
export function advanceEscape(run,p,prevS,prevLateral,pace,dt){
 if(run.caught)return null;
 run.elapsed+=dt;const hit=obstacleContact(run,p,prevS,prevLateral);
 const barriers=Math.max(0,p.crashes-run.lastBarrier);run.lastBarrier=p.crashes;
 if(!run.enabled)return hit;
 const target=Math.max(5.5,pace*1.0);
 const chaseTarget=run.elapsed<2.2?Math.min(target,p.speed+1):target;
 run.rivalSpeed+=clamp(chaseTarget-run.rivalSpeed,-8*dt,4.5*dt);
 const penalty=barriers*11.0+(hit?13.0:0);
 run.gap=clamp(run.gap+(p.s-prevS)-run.rivalSpeed*dt-penalty,0,maxGap);
 if(run.gap<=catchGap&&!p.finished){run.gap=catchGap;run.caught=true;}
 return hit;
}
