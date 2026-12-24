import {ticks,validateAttack,attackSettings} from './content.js'

export function createDebug({actors,player,defs,data,policy,settings,queue,emit,makeActor}){
  // Lab mutations are explicit, synchronous between ticks, and never touch source JSON.
  let nextActorId=actors.length

  function debug(command,tick){
    const {type,id,key,value}=command
    const actor=actors.find(item=>item.id===id)

    if(type==='lab'){
      settings.lab=value
      if(settings.lab && player.hp) settings.result=''
      else if(player.hp && !actors.some(a=>a!==player && a.hp)) settings.result='Arena cleared'
    }else if(type==='ai'){
      settings.ai=Boolean(value)
    }else if(type==='attacks'){
      settings.attacks=Boolean(value)
    }else if(type==='policy'){
      if(!Object.hasOwn(policy,key) || typeof value!=='boolean') throw Error('Invalid policy')
      policy[key]=value
      for(const a of actors){
        if(!policy.statuses) a.statuses=[]
        if(!policy.knockback) a.kx=a.kz=0
      }
    }else if(type==='spawn'){
      const def=defs.actors[key]
      if(def?.team!=='enemy' || !Number.isInteger(value)||value<1||value>10) throw Error('Choose 1-10 foes')
      if(actors.length+value>51) throw Error('Limit reached. Clear foes first.')
      const added=[]
      for(let i=0;i<value;i++){
        const x=command.x+(i-(value-1)/2)*(2*def.radius+.08)
        const z=command.z
        if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)+def.radius>data.arena[0]||
          Math.abs(z)+def.radius>data.arena[1]) throw Error('Group would cross arena edge')
        if(actors.some(a=>a.hp && Math.hypot(x-a.x,z-a.z)<a.radius+def.radius)) throw Error('Spawn overlaps an actor')
        const foe=makeActor(nextActorId+i,def,x,z)
        foe.target=player.id
        foe.face=Math.atan2(player.x-x,player.z-z)
        added.push(foe)
      }
      actors.push(...added)
      nextActorId+=added.length
      for(const foe of added) emit('spawn',foe)
      if(player.hp) settings.result=''
    }else if(type==='remove'){
      if(id===player.id) throw Error('Select a foe')
      for(const foe of actors.slice()){
        if(foe===player || (id!=null && foe.id!==id)) continue
        actors.splice(actors.indexOf(foe),1)
        for(const commands of queue.values()) commands.delete(foe.id)
        for(const other of actors){
          if(other.target===foe.id) other.target=null
          for(const status of other.statuses) if(status.source===foe.id) status.source=null
          if(other.execution) other.execution.victims=other.execution.victims.filter(v=>v!==foe.id)
        }
        emit('despawn',foe)
      }
    }else if(type==='attackSettings'){
      const skill=defs.abilities[key]
      if(!skill) throw Error('Unknown ability')
      const next=attackSettings(value)
      validateAttack({id:key,...next})
      Object.assign(skill,next)
    }else if(type==='range'){
      if(!defs.hitboxes[key]||!Number.isFinite(value)||value<=0||value>30) throw Error('Range must be above 0 and at most 30')
      defs.hitboxes[key].range=value
    }else if(type==='effect'){
      const effect=defs.effects[key]
      if(!effect||!Number.isFinite(value)||value<=0||value>1000) throw Error('Effect must be above 0 and at most 1000')
      const field={damage:'damage',push:'speed',stagger:'duration',periodicDamage:'damage'}[effect.type]
      effect[field]=value
    }else if(type==='edit'){
      if(!actor || !Number.isFinite(value)) throw Error('Invalid actor or number')
      if(key==='hp' && value>0 && value<=actor.maxHp){
        if(!actor.hp) actor.phase='idle'
        actor.hp=value
        if(player.hp) settings.result=''
      }else if(key==='speed' && value>=0 && value<=20) actor.speed=value
      else if(key==='face' && !actor.execution) actor.face=value*Math.PI/180
      else if(key==='clear') actor.statuses=[]
      else if(key==='burn' && defs.effects.burn && actor.hp && policy.statuses){
        const burn=defs.effects.burn
        actor.statuses=actor.statuses.filter(s=>s.id!=='burn')
        actor.statuses.push({id:'burn',source:null,next:tick+ticks(burn.interval),end:tick+ticks(burn.duration)})
      }else throw Error('Check bounds, status toggle or attack lock')
      emit('override',actor,{key,value})
    }else throw Error('Unknown debug action')

  }

  return debug
}

