import {ticks} from './content.js'

export function applyEffects({attacker,target,execution,skill},defs,policy,tick,emit){
  const friendly=attacker.team===target.team
  const canDamage=!friendly || policy.friendlyDamage
  const canReact=!friendly || policy.friendlyInterrupt
  const effects=skill.effects.map(id=>defs.effects[id])
  const damage=canDamage?effects.reduce((sum,e)=>sum+(e.type==='damage'?e.damage:0),0):0
  target.hp=Math.max(0,target.hp-damage)
  emit('hit',attacker,{execution,target:target.id,damage})
  for(const effect of effects){
    if(effect.type==='periodicDamage' && canDamage && policy.statuses!==false){
      const existing=target.statuses.find(status=>status.id===effect.id)
      const status=existing??{id:effect.id,next:tick+ticks(effect.interval)}
      if(!existing) target.statuses.push(status)
      status.end=tick+ticks(effect.duration)
      status.source=attacker.id
      emit('status',target,{effect:effect.id,by:attacker.id})
    }
    if(!canReact) continue
    if(effect.type==='push' && policy.knockback!==false){
      const angle=Math.atan2(target.x-attacker.x,target.z-attacker.z)
      target.kx+=Math.sin(angle)*effect.speed
      target.kz+=Math.cos(angle)*effect.speed
    }
    if(effect.type==='stagger' && policy[target.team+'Stagger']){
      if(target.execution) emit('interrupted',target,{by:attacker.id})
      target.execution=null
      target.phase='stagger'
      target.remaining=ticks(effect.duration)
      target.vx=target.vz=0
      emit('stagger',target,{by:attacker.id,duration:target.remaining})
    }
  }
}

export function updateStatuses(actor,defs,tick,emit){
  for(const status of actor.statuses){
    if(tick!==status.next) continue
    const effect=defs.effects[status.id]
    actor.hp=Math.max(0,actor.hp-effect.damage)
    status.next+=ticks(effect.interval)
    emit(effect.id,actor,{damage:effect.damage,by:status.source})
  }
  actor.statuses=actor.statuses.filter(status=>tick<status.end)
}
