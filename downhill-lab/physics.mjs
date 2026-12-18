export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const mix=(a,b,t)=>a+(b-a)*t;
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const defaults={mode:'auto',maxSpeed:100,accel:5.2,steer:1.15,grip:0.42,gripLimit:6.8,brake:10.5,slideTurn:1.8,tuck:1.25,cameraDistance:4.5,cameraHeight:2.05,fov:64,shake:0.5,vibration:true};
export const roadWidth=8.8;
const turns=[[100,115,0.75],[265,80,-1.08],[395,135,.8],[580,70,1.75],[735,105,-1.45],[900,110,1.05],[1085,73,-1.7],[1240,118,.98],[1390,95,-.92],[1535,65,.60]];
export const length=1680,step=2;
function curvature(s){let k=0; for(const [start,len,a] of turns){const t=(s-start)/len;if(t>0&&t<1) k+=a/len*(1-Math.cos(2*Math.PI*t));}return k;}
function grade(s){return .105+.065*Math.sin(s*.013)+.025*Math.sin(s*.035+1.2);}
export const track=[];
let x=0,y=230,z=0,heading=0;
for(let s=0;s<=length;s+=step){track.push({s,x,y,z,heading,k:curvature(s),grade:grade(s)}); heading+=curvature(s+step/2)*step; x+=Math.sin(heading)*step;z-=Math.cos(heading)*step;y-=grade(s+step/2)*step;}
export function sample(s){const v=clamp(s,0,length)/step,i=Math.min(track.length-2,Math.floor(v)),t=v-i;const a=track[i],b=track[i+1];return {s:clamp(s,0,length),x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),heading:mix(a.heading,b.heading,t),k:mix(a.k,b.k,t),grade:mix(a.grade,b.grade,t)};}
export function newRun(){return {s:8,lateral:0,speed:8,yaw:0,slide:0,slideSign:1,hold:0,time:0,crashes:0,impact:0,understeer:0,finished:false};}
export function tick(p,input,c,dt){if(p.finished)return; const road=sample(p.s);const steer=clamp(input.steer||0,-1,1),tuck=input.tuck&&!input.slide; p.hold=input.slide?p.hold+dt:0;
let target=0;if(input.slide){if(c.mode==='manual')target=.25+.75*Math.abs(steer);else if(c.mode==='progressive')target=.22+.78*clamp(p.hold/0.8,0,1);else target=.80; if(Math.abs(steer)>.12)p.slideSign=Math.sign(steer);else if(Math.abs(road.k)>.003)p.slideSign=Math.sign(road.k);}
p.slide=mix(p.slide,target,1-Math.exp(-dt*9));const speedRatio=clamp(p.speed/(c.maxSpeed/3.6),0,1);
// A real steering budget: at high speed the wheels cannot follow tight radii.
const baseTurn=c.steer*(1-.22*speedRatio)*(tuck?.78:1);
const turnRate=mix(baseTurn,baseTurn*c.slideTurn,p.slide);
let rel=wrap(p.yaw-road.heading);
// Mild neutral centering only; never silently follow road curvature at full speed.
const assist=(Math.abs(steer)<.12?.65:.12)*c.grip;
const gripAccel=c.gripLimit*(tuck?.86:1);
const lateralAccel=mix(gripAccel,gripAccel*c.slideTurn,p.slide);
const yawLimit=lateralAccel/Math.max(3.5,p.speed);
const desired=steer*turnRate-rel*assist;
p.understeer=clamp((Math.abs(desired)-yawLimit)/Math.max(yawLimit,.01),0,1);
p.yaw=wrap(p.yaw+clamp(desired,-yawLimit,yawLimit)*dt);
rel=wrap(p.yaw-road.heading);
const top=c.maxSpeed/3.6*(tuck?1.08:1),gravity=c.accel*(.42+road.grade*5.4)*(tuck?c.tuck:1);
const drag=gravity*Math.pow(p.speed/top,2);p.speed=clamp(p.speed+(gravity-drag-c.brake*p.slide*(.55+.45*p.slide))*dt,2.5,top);
p.lateral+=Math.sin(rel)*p.speed*dt; const progress=Math.max(.3,Math.cos(rel)*p.speed)/Math.max(.4,1-road.k*p.lateral);p.s=Math.min(length,p.s+progress*dt);
const edge=roadWidth/2-.25;
if(Math.abs(p.lateral)>edge){const sign=Math.sign(p.lateral);p.lateral=sign*edge;const newRoad=sample(p.s);if(p.impact<=0){p.crashes++;p.time+=1.5;p.speed=Math.max(4,p.speed*.48);p.impact=.65;}else p.speed=Math.max(3,p.speed-4*dt);p.yaw=wrap(newRoad.heading-sign*.17);}
p.impact=Math.max(0,p.impact-dt);p.time+=dt;if(p.s>=length-0.1)p.finished=true;
}
