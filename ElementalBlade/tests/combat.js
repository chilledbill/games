import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createSimulation,clock} from '../src/sim.js'
import {touches} from '../src/combat.js'
const data=()=>JSON.parse(readFileSync(new URL('../content/arena.json',import.meta.url),'utf8'))
const setup=(positions=[[0,1.5]],edit=()=>{})=>{
  const d=data()
  d.spawns=[['hero',0,0],...positions.map(p=>['sentinel',...p])]
  edit(d)
  return createSimulation(d,{ai:false})
}
const attack=(s,id=0,face=0,tick)=>s.enqueue({id,face,attack:true,tick})
const run=(s,n)=>Array.from({length:n},()=>s.step()).flat()
const actor=(s,id=0)=>s.getView().actors[id]
let passed=0
function test(name,f){ f();console.log('OK',name);passed++ }

test('phase boundaries, one hit, no restart or turn',()=>{
  const s=setup()
  attack(s)
  for(let i=2;i<=30;i++)attack(s,0,Math.PI,i)
  const events=run(s,30)
  assert.deepEqual(events.filter(e=>e.type==='phase'&&!e.id).map(e=>[e.tick,e.phase]),[[1,'windup'],[10,'active'],[17,'recovery']])
  assert.equal(events.filter(e=>e.type==='rejected').length,29)
  assert.equal(actor(s,1).hp,24)
  assert.equal(actor(s).face,0)
  s.step();assert.equal(actor(s).phase,'idle')
})
test('three contacts, rear excluded',()=>{
  const s=setup([[-1,1],[0,1],[1,1],[0,-1]])
  attack(s);run(s,30)
  assert.deepEqual(s.getView().actors.map(a=>a.hp),[100,24,24,24,36])
})
test('edge radius and range',()=>{
  const hit=(x,z)=>touches({x:0,z:0,face:0},{x,z,radius:.5},{angle:90,range:2})
  assert(hit(0,2.5)&&hit(1.5,1)&&!hit(0,2.51)&&!hit(2,1))
})
test('windup interrupted and stagger blocks through tick 28',()=>{
  const s=setup()
  attack(s);attack(s,1,Math.PI)
  attack(s,1,Math.PI,28);attack(s,1,Math.PI,29)
  const events=run(s,50)
  assert(events.some(e=>e.type==='interrupted'&&e.id===1))
  assert(events.some(e=>e.tick===28&&e.reason==='stagger'))
  assert(events.some(e=>e.tick===29&&e.type==='attack'))
  assert.equal(actor(s).hp,100)
})
test('friendly damage and interruption independent',()=>{
  for(const friendlyDamage of [false,true]) for(const friendlyInterrupt of [false,true]){
    const s=setup([[0,2],[0,3]],d=>Object.assign(d.policy,{friendlyDamage,friendlyInterrupt}))
    attack(s,1);attack(s,2,0,20);run(s,40)
    assert.equal(actor(s,2).hp,friendlyDamage?27:36)
    assert.equal(actor(s,2).phase,friendlyInterrupt?'stagger':'windup')
  }
})
test('simultaneous lethal hits trade, defeat takes priority',()=>{
  const s=setup(undefined,d=>{d.actors[0].hp=9;d.actors[1].hp=12;d.policy.playerStagger=true})
  attack(s,1,Math.PI);attack(s,0,0,31)
  assert.equal(run(s,40).filter(e=>e.type==='hit').length,2)
  assert.equal(s.getView().result,'Defeated')
  assert(s.getView().actors.every(a=>!a.execution&&!a.hp))
})
test('optional burn preserves pulse on refresh then expires',()=>{
  const s=setup(undefined,d=>{d.abilities[0].effects=['wide_slash_impact','burn'];d.actors[1].hp=100})
  attack(s);attack(s,0,0,34)
  const e=run(s,163).filter(e=>e.type==='burn')
  assert.deepEqual(e.map(v=>v.tick),[40,70,100,130,160])
  assert.deepEqual(actor(s,1).statuses,[])
})
test('movement, separation and wall bounds',()=>{
  const s=setup()
  for(let i=0;i<200;i++){s.enqueue({z:1});s.step()}
  assert(actor(s,1).z<=5.03 && actor(s).z>4)
  assert(actor(s,1).z-actor(s).z>.86)
})
test('content errors fail early, enemy variant uses existing logic',()=>{
  assert.throws(()=>setup(undefined,d=>d.actors[1].abilities=['bad']),/sentinel.abilities/)
  assert.throws(()=>setup([[0,0]]),/overlap/)
  const d=data()
  d.actors.push({...d.actors[1],id:'fast',speed:3})
  d.spawns[1][0]='fast'
  const s=createSimulation(d);s.step()
  assert(Math.abs(actor(s,1).vz-3)<1e-9)
})
test('AI closes and attacks, copied views cannot alter simulation',()=>{
  const s=createSimulation(data())
  actor(s).hp=0
  assert.equal(actor(s).hp,100)
  assert(run(s,300).some(e=>e.type==='hit'&&e.target===0))
})
test('same commands at 30, 60, 144 fps, single tick and pause',()=>{
  function trial(fps){
    const s=createSimulation(data())
    attack(s,0,Math.PI,60)
    const update=clock(()=>s.step())
    update(0);assert.equal(s.getView().tick,0)
    s.step();assert.equal(s.getView().tick,1)
    for(let i=0;i<fps*3;i++)update(1/fps)
    assert.equal(s.getView().tick,181)
    return s.getView()
  }
  assert.deepEqual(trial(30),trial(60));assert.deepEqual(trial(144),trial(60))
})
test('damage-only hit leaves enemy windup intact, second ability can stagger',()=>{
  const s=setup(undefined,d=>{
    d.abilities.push({...d.abilities[0],id:'light',effects:['wide_slash_impact'],cooldown:2})
    d.actors[0].abilities=['light','wide_slash']
  })
  attack(s);attack(s,1,Math.PI)
  run(s,10)
  assert.equal(actor(s,1).phase,'windup')
  s.enqueue({tick:31,attack:true,abilityId:'wide_slash'})
  run(s,30)
  assert.equal(actor(s,1).phase,'stagger')
  assert(actor(s).cooldowns.light>0)
})
test('player order independent, circle reaches behind, unowned skill rejected',()=>{
  const s=setup([[0,-1]],d=>{
    d.spawns.reverse()
    d.hitboxes[0]={id:'wide_slash',type:'circle',range:2}
  })
  s.enqueue({attack:true,abilityId:'cleave'})
  assert.equal(s.step()[0].reason,'unowned ability')
  s.enqueue({attack:true,face:0})
  run(s,10)
  assert.equal(actor(s,0).hp,24)
})
test('lab clear, blocked spawn, new IDs and no orphan commands',()=>{
  const s=setup()
  s.debug({type:'lab',value:true})
  attack(s,1)
  s.debug({type:'remove'})
  assert.equal(s.step().length,0)
  assert.equal(s.getView().result,'')
  const spawn={type:'spawn',key:'sentinel',value:3,x:0,z:2}
  assert.throws(()=>s.debug({...spawn,z:0}),/overlaps/)
  assert.throws(()=>s.debug({...spawn,x:9}),/edge/)
  assert.equal(s.getView().actors.length,1)
  assert.deepEqual(s.debug(spawn).map(e=>e.id),[2,3,4])
  assert.throws(()=>s.debug({type:'remove',id:0}),/foe/)
  attack(s);run(s,10)
  s.debug({type:'remove',id:3})
  assert.deepEqual(actor(s).execution.victims,[2,4])
})
test('lab overrides stay local and affect real combat',()=>{
  const d=data()
  const s=createSimulation(d)
  s.debug({type:'range',key:'wide_slash',value:6})
  s.debug({type:'effect',key:'wide_slash_impact',value:20})
  s.debug({type:'policy',key:'enemyStagger',value:false})
  s.debug({type:'ai',value:false})
  attack(s,0,Math.PI)
  run(s,10)
  assert.equal(actor(s,1).hp,16)
  assert.equal(actor(s,1).phase,'idle')
  const fresh=createSimulation(d).getView()
  assert.equal(fresh.ranges.wide_slash,2.4)
  assert.equal(fresh.effects.find(e=>e.id==='wide_slash_impact').damage,12)
  assert(fresh.policy.enemyStagger && fresh.ai)
})
test('AI attack toggle preserves pursuit and manual attack validation',()=>{
  const s=createSimulation(data())
  s.debug({type:'attacks',value:false})
  run(s,170)
  assert(actor(s,1).z>-3)
  assert.equal(actor(s).hp,100)
  attack(s,1)
  assert(s.step().some(e=>e.type==='attack'))
  attack(s,1)
  assert(s.step().some(e=>e.reason==='windup'))
})
test('status overrides and disable clear pending damage',()=>{
  const s=setup()
  s.debug({type:'edit',id:1,key:'burn',value:0})
  run(s,30)
  assert.equal(actor(s,1).hp,34)
  s.debug({type:'policy',key:'statuses',value:false})
  run(s,120)
  assert.equal(actor(s,1).hp,34)
  assert.deepEqual(actor(s,1).statuses,[])
})
test('slash movement respects all phase boundaries without turning or restarting',()=>{
  const s=setup([[0,-4]])
  for(let tick=1;tick<=31;tick++){
    s.enqueue({x:1,z:1,attack:true,face:tick===1?0:Math.PI})
    s.step()
    const a=actor(s)
    const ratio=tick<=9||tick===31?.3:tick<=16?0:1
    assert(Math.abs(Math.hypot(a.vx,a.vz)-5.6*ratio)<1e-8)
    assert.equal(a.face,tick===31?Math.PI:0)
    assert.equal(a.execution.id,tick===31?2:1)
  }
})
test('lab timing settings are validated, isolated and sampled at attack start',()=>{
  const s=setup([[0,-4]])
  attack(s);s.step()
  const change=value=>s.debug({type:'attackSettings',key:'wide_slash',value})
  const value={windup:0,active:.05,recovery:0,cooldown:.2,movement:{active:50}}
  assert.throws(()=>change({...value,active:0}),/positive/)
  assert.throws(()=>change({...value,movement:{active:101}}),/100%/)
  change(value)
  run(s,29)
  assert.equal(actor(s).phase,'recovery')
  s.enqueue({attack:true,x:1});s.step()
  assert.equal(actor(s).phase,'active')
  assert.equal(actor(s).remaining,3)
  assert.equal(actor(s).vx,2.8)
  run(s,3)
  assert.equal(actor(s).cooldowns.wide_slash,12)
  assert.equal(setup().getView().attacksById.wide_slash.recovery,.24)
})
test('1 HP still accepts movement and the lethal hit ends combat exactly once',()=>{
  const s=setup()
  s.debug({type:'edit',id:0,key:'hp',value:1})
  s.enqueue({x:1})
  s.step()
  assert(actor(s).x>0)
  assert.equal(s.getView().result,'')
  attack(s,1,Math.PI)
  const events=run(s,60)
  assert.equal(events.filter(e=>e.type==='defeat' && e.id===0).length,1)
  assert.equal(actor(s).hp,0)
  assert.equal(s.getView().result,'Defeated')
  const final=s.getView()
  assert.deepEqual(s.step(),[])
  assert.deepEqual(s.getView(),final)
})
console.log(passed+' passed')
