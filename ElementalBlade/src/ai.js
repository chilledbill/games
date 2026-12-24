export function chooseTarget(actor,live){
  let nearest=null, best=Infinity
  for(const other of live){
    if(other.team===actor.team) continue
    const distance=Math.hypot(other.x-actor.x,other.z-actor.z)
    if(distance<best){
      nearest=other
      best=distance
    }
  }
  return nearest
}

export function decide(actor,target,defs,positioning,live){
  const definition=defs.actors[actor.definition]
  const rules=defs.behaviors[definition.behavior].rules
  const x=target.x-actor.x, z=target.z-actor.z
  const distance=Math.hypot(x,z)
  let reach=0
  const inReach=actor.abilities.filter(id=>{
    const shape=defs.hitboxes[defs.abilities[id].hitbox]
    reach=Math.max(reach,shape.range+target.radius*0.55)
    return distance<=shape.range+target.radius*0.55
  })
  const ready=inReach.find(id=>!actor.cooldowns[id])
  const [reason,action]=rules.find(([when])=>
    when==='always' || (when==='readyInReach' && ready) ||
    (when==='outsideReach' && !inReach.length))
  actor.reason=reason
  if(actor.plan){
    if(action!=='approach') actor.plan.goal=null
    if(action==='approach'){
      const direction=positioning.approach(actor,target,live,reach)
      return {...direction,face:Math.atan2(x,z),attack:false}
    }
  }
  return {
    x:action==='approach'?x:0, z:action==='approach'?z:0,
    face:Math.atan2(x,z), attack:action==='attack', abilityId:ready
  }
}
