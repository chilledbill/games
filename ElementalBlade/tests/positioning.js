import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createSimulation} from '../src/sim.js'
import {touches} from '../src/combat.js'

const content=()=>JSON.parse(readFileSync('content/arena.json'))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function setup(count,edit=()=>{}){
  const data=content()
  data.actors[0].hp=100000
  data.spawns=[['hero',0,1.5]]
  for(let i=0;i<count;i++) data.spawns.push(['sentinel',(i-(count-1)/2)*1.03,-3])
  edit(data)
  return createSimulation(data)
}

function trial(count,moving,attacks,enabled=true){
  const sim=setup(count,d=>{if(!enabled) d.behaviors[1].positioning=false})
  if(!attacks) sim.debug({type:'attacks',value:false})
  let contact=0,tail=0,flanks=0,swings=0,aoe=0,minGap=99,peak=0
  for(let i=0;i<720;i++){
    if(moving) sim.enqueue({x:moving==='circle'?Math.cos(i/42):(i%120<60?1:-1),z:moving==='circle'?Math.sin(i/42):0})
    const events=sim.step()
    const [player,...group]=sim.getView().actors
    const reserved=group.map(a=>a.plan?.slot).filter(id=>id!=null)
    assert.equal(new Set(reserved).size,reserved.length)
    swings+=events.filter(e=>e.type==='attack').length
    for(const [j,a] of group.entries()){
      assert(Number.isFinite(a.x+a.z) && Math.abs(a.x)<=8.531 && Math.abs(a.z)<=5.031)
      if(a.reason==='flank') flanks++
      if(i<360) continue
      if(i>=660 && a.phase==='moving') tail++
      for(const b of group.slice(j+1)){
        const gap=distance(a,b)-a.radius-b.radius
        if(gap<.005) contact++
        minGap=Math.min(gap,minGap)
      }
    }
    if(i>=360){
      peak=Math.max(peak,group.filter(a=>distance(a,player)<=1.77).length)
      aoe=Math.max(aoe,group.filter(a=>touches({...player,face:Math.PI},a,{range:2.4,angle:150})).length)
    }
  }
  return {count,moving,attacks,enabled,contact,tail,flanks,swings,aoe,peak,minGap:minGap.toFixed(3)}
}
for(const n of [2,4,6,10]){
  for(const [moving,attacks] of [[false,false],[false,true],[true,true]]){
    const result=trial(n,moving,attacks)
    const original=trial(n,moving,attacks,false)
    assert(result.contact<=original.contact,'more sustained contact than direct pursuit')
    if(!attacks){
      assert.equal(result.tail,0,'group should settle')
      assert(result.peak>=Math.min(n,8))
      assert(result.aoe>=2)
      if(n>=4) assert(result.flanks>0)
    }else assert(result.swings>0)
    console.log(n,moving?'strafe':attacks?'standing':'spacing only',
      'near-contact pair ticks',original.contact,'->',result.contact,
      'swings',result.swings,'peak slash coverage',result.aoe)
  }
  const orbit=trial(n,'circle',true)
  console.log(n,'continuous circle','near-contact pair ticks',orbit.contact,'swings',orbit.swings)
  assert(orbit.contact<10)
}

function advance(sim,n){
  for(let i=0;i<n;i++) sim.step()
  return sim.getView()
}

// A reservation is not an attack token, even with fewer slots than attackers.
{
  const sim=setup(4,d=>{
    d.positioning.slotCount=1
    d.spawns=[['hero',0,0],['sentinel',0,1.5],['sentinel',0,-1.5],
      ['sentinel',1.5,0],['sentinel',-1.5,0]]
  })
  assert.equal(sim.step().filter(e=>e.type==='attack').length,4)
  const foes=sim.getView().actors.slice(1)
  assert.equal(foes.filter(a=>a.plan.slot!==null).length,1)
  assert(foes.every(a=>a.vx===0 && a.vz===0 && !a.plan.goal))
  sim.debug({type:'ai',value:false})
  assert(sim.getView().actors.every(a=>!a.plan))
}

// Damage and knockback override approach. Reacquisition waits for stagger to expire.
{
  const sim=setup(2,d=>{d.spawns[1]=['sentinel',0,0]})
  sim.enqueue({attack:true,face:Math.PI})
  const foe=advance(sim,10).actors[1]
  assert.equal(foe.phase,'stagger')
  assert(!foe.plan && !foe.execution && foe.kz<0)
  const knocked=advance(sim,1).actors[1]
  assert(knocked.z<foe.z && !knocked.plan && !knocked.vz)
  assert(advance(sim,20).actors[1].plan)
}

// A blocked queue settles at the corner and fills a vacated lane.
{
  const sim=setup(10,d=>{d.spawns[0]=['hero',8.6,5.1]})
  sim.debug({type:'attacks',value:false})
  const settled=advance(sim,840)
  assert.deepEqual(advance(sim,60).actors.map(a=>[a.x,a.z]),settled.actors.map(a=>[a.x,a.z]))
  const front=view=>view.actors.slice(1).filter(a=>distance(a,view.actors[0])<=1.77)
  const victim=front(settled)[0]
  sim.debug({type:'remove',id:victim.id})
  const replaced=advance(sim,480)
  assert(!replaced.actors.some(a=>a.id===victim.id))
  assert(front(replaced).length>=front(settled).length)
  for(let i=0;i<100;i++){
    sim.enqueue({x:-1})
    sim.step()
  }
  assert(sim.getView().actors.some(a=>a.plan?.goal))
}

// Profile opt-out, configuration validation, reservation stability and overrides.
{
  const sim=setup(2,d=>{
    d.actors.push({...d.actors[1],id:'legacy',behavior:'direct'})
    d.behaviors.push({id:'direct',rules:d.behaviors[1].rules})
    d.spawns[2][0]='legacy'
  })
  const view=advance(sim,45)
  assert.equal(view.actors[1].plan.reviews,1)
  assert(!view.actors[2].plan)
  assert.throws(()=>sim.debug({type:'positioning',value:{...view.positioning,slotCount:1.5}}))
  sim.debug({type:'positioning',value:{...view.positioning,slotCount:3,radius:2.5}})
  assert.equal(sim.getView().slots.length,3)
  assert.equal(sim.getView().actors[1].plan,null)
  assert(advance(sim,1).actors[1].plan)
}
console.log('Positioning checks passed')
