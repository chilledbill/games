import {createPositioning,slotPoints,validatePositioning} from './positioning.js'
import {createDebug} from './debug.js'
import {validate,attackSettings} from './content.js'
import {chooseTarget,decide} from './ai.js'
import {advance,applyCommand,resolveCombat} from './combat.js'
import {moveActors} from './movement.js'
import {updateStatuses} from './effects.js'

const copy=value=>JSON.parse(JSON.stringify(value))

function makeActor(id,definition,x,z){
  const {hp,radius,speed,team,asset,abilities}=definition
  return {id,definition:definition.id,x,z,face:Math.PI,hp,maxHp:hp,radius,speed,team,asset,
    abilities:[...abilities],cooldowns:Object.fromEntries(abilities.map(key=>[key,0])),
    vx:0,vz:0,kx:0,kz:0,phase:'idle',remaining:0,execution:null,statuses:[],reason:'',target:null}
}

export function createSimulation(source,{ai=true}={}){
  const data=copy(source), defs=validate(data), policy=data.policy
  policy.statuses=true
  policy.knockback=true
  const actors=data.spawns.map(([name,x,z],id)=>makeActor(id,defs.actors[name],x,z))
  const positioning=createPositioning(data,defs)
  const player=actors.find(actor=>actor.team==='player')
  for(const actor of actors){
    if(actor===player) continue
    actor.target=player.id
    actor.face=Math.atan2(player.x-actor.x,player.z-actor.z)
  }
  let tick=0,serial=0,events=[]
  const queue=new Map()
  const nextId=()=>++serial
  function enqueue({tick:at=tick+1,id=player.id,x=0,z=0,face,attack=false,abilityId}){
    if(!Number.isSafeInteger(at)||at<=tick||!actors.some(a=>a.id===id)||
      ![x,z,face??0].every(Number.isFinite)||typeof attack!=='boolean') throw Error('Invalid command')
    if(!queue.has(at)) queue.set(at,new Map())
    queue.get(at).set(id,{x,z,face,attack,abilityId})
  }
  function emit(type,actor,details={}){
    events.push({tick,type,id:actor.id,execution:actor.execution?.id??null,...details})
  }
  const settings={lab:false,result:'',ai,attacks:true}
  const change=createDebug({actors,player,defs,data,policy,settings,queue,emit,makeActor})
  function debug(command){
    events=[]
    if(command.type==='positioning'){
      validatePositioning(command.value)
      Object.assign(data.positioning,command.value)
      positioning.clear(actors)
    }else{
      change(command,tick)
      if(command.type==='ai' || command.type==='range') positioning.clear(actors)
    }
    return events
  }
  function step(){
    if(settings.result) return []
    tick++
    events=[]
    const live=actors.filter(actor=>actor.hp>0)
    const commands=queue.get(tick)??new Map()
    queue.delete(tick)
    if(settings.ai) positioning.prepare(live,tick)
    for(const actor of live){
      const before=actor.phase
      advance(actor)
      let command=commands.get(actor.id)
      actor.reason=command?'command':'locked'
      if(!command && actor!==player && settings.ai && actor.phase==='idle'){
        const target=chooseTarget(actor,live)
        actor.target=target?.id??null
        if(target) command=decide(actor,target,defs,positioning,live)
        if(command?.attack && !settings.attacks){
          command.attack=false
          actor.reason='attacks disabled'
        }
      }
      if(actor!==player && settings.ai && !commands.has(actor.id) && (actor.execution || command?.attack)){
        const target=chooseTarget(actor,live)
        if(target) command={...command,x:target.x-actor.x,z:target.z-actor.z}
      }
      applyCommand(actor,command??{},defs,emit,nextId)
      if(before!==actor.phase) emit('phase',actor,{phase:actor.phase})
    }
    moveActors(live,data.arena)
    resolveCombat(live,defs,policy,tick,emit)
    for(const actor of live){
      updateStatuses(actor,defs,tick,emit)
      if(!actor.hp || actor.phase==='stagger') actor.plan=null
      if(actor.plan && actor.phase!=='moving') actor.plan.goal=null
      if(!actor.hp){
        actor.phase='defeated'
        actor.execution=actor.target=null
        actor.statuses=[]
        actor.vx=actor.vz=actor.kx=actor.kz=actor.remaining=0
        emit('defeat',actor)
      }
    }
    if(!player.hp) settings.result='Defeated'
    else if(!settings.lab && !actors.some(actor=>actor.team!==player.team && actor.hp)) settings.result='Arena cleared'
    if(settings.result) for(const actor of actors){actor.target=null;actor.plan=null}
    return events
  }
  return {enqueue,step,debug,getView:()=>copy({
    tick,actors,result:settings.result,playerId:player.id,policy,ai:settings.ai,attacks:settings.attacks,effects:data.effects,
    positioning:data.positioning,slots:slotPoints(player,data.positioning),
    attacksById:Object.fromEntries(data.abilities.map(skill=>[skill.id,attackSettings(skill)])),
    ranges:Object.fromEntries(data.hitboxes.map(shape=>[shape.id,shape.range]))
  })}
}

export function clock(step){
  let debt=0
  return seconds=>{
    debt+=Math.min(seconds,0.2)*60
    while(debt>=1-1e-9){ step(); debt-- }
  }
}

