import {ticks,attackSettings} from './content.js'
import {applyEffects} from './effects.js'

const clamp=(value,limit)=>Math.max(-limit,Math.min(limit,value))

// Distance to the closest point of a filled circular sector, including its tips.
export function touches(a,b,skill){
  const x=b.x-a.x,z=b.z-a.z,d=Math.hypot(x,z)
  if(skill.type==='circle') return d<=skill.range+b.radius
  const delta=Math.atan2(x,z)-a.face
  const outside=Math.max(0,Math.acos(clamp(Math.cos(delta),1))-skill.angle*Math.PI/360)
  const along=Math.max(0,Math.min(skill.range,d*Math.cos(outside)))
  return Math.hypot(d*Math.cos(outside)-along,d*Math.sin(outside))<=b.radius+1e-8
}

export function advance(actor){
  for(const id of actor.abilities){
    if(actor.cooldowns[id]) actor.cooldowns[id]--
  }
  if(actor.remaining && --actor.remaining) return
  const skill=actor.execution?.settings
  if(actor.phase==='windup'){
    actor.phase='active'
    actor.remaining=ticks(skill.active)
  }else if(actor.phase==='active' && skill.recovery){
    actor.phase='recovery'
    actor.remaining=ticks(skill.recovery)
  }else{
    if(skill) actor.cooldowns[actor.execution.abilityId]=ticks(skill.cooldown)
    actor.execution=null
    actor.phase='idle'
  }
}

// Voluntary movement can resume without changing facing or ending the attack.
function attackMovement(actor,x,z){
  if(!actor.execution || (!x && !z)) return
  const percent=actor.execution.settings.movement[actor.phase]
  const factor=actor.speed*(percent/100)/Math.hypot(x,z)
  actor.vx=x*factor
  actor.vz=z*factor
}

export function applyCommand(actor,command,defs,emit,nextId){
  const {x=0,z=0,face,attack,abilityId=actor.abilities[0]}=command
  actor.vx=actor.vz=0
  if(actor.phase!=='idle'){
    attackMovement(actor,x,z)
    if(attack) emit('rejected',actor,{reason:actor.phase})
    return
  }
  if(face!=null) actor.face=face
  else if(x||z) actor.face=Math.atan2(x,z)
  if(attack){
    if(!actor.abilities.includes(abilityId)){
      emit('rejected',actor,{reason:'unowned ability'})
    }else if(actor.cooldowns[abilityId]){
      emit('rejected',actor,{reason:'cooldown'})
    }else{
      const skill=defs.abilities[abilityId]
      actor.execution={id:nextId(),abilityId,victims:[],settings:attackSettings(skill)}
      actor.phase=skill.windup?'windup':'active'
      actor.remaining=ticks(skill.windup||skill.active)
      attackMovement(actor,x,z)
      emit('attack',actor,{ability:abilityId})
      return
    }
  }
  if(x||z){
    const factor=actor.speed/Math.hypot(x,z)
    actor.phase='moving'
    actor.vx=x*factor
    actor.vz=z*factor
  }
}

// Gather every contact before resolving any interruption so simultaneous swings trade.
export function resolveCombat(live,defs,policy,tick,emit){
  const hits=[]
  for(const attacker of live){
    if(attacker.phase!=='active') continue
    const execution=attacker.execution
    const skill=defs.abilities[execution.abilityId]
    for(const target of live){
      if(attacker===target || execution.victims.includes(target.id)) continue
      if(!touches(attacker,target,defs.hitboxes[skill.hitbox])) continue
      if(attacker.team===target.team && !policy.friendlyDamage && !policy.friendlyInterrupt) continue
      execution.victims.push(target.id)
      hits.push({attacker,target,execution:execution.id,skill})
    }
  }
  for(const hit of hits) applyEffects(hit,defs,policy,tick,emit)
}
