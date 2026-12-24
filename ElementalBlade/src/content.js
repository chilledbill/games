export const ticks = seconds => seconds === 0 ? 0 : Math.max(1,Math.round(seconds*60))

export function attackSettings(skill){
  const {windup,active,recovery,cooldown}=skill
  return {windup,active,recovery,cooldown,movement:{windup:0,active:0,recovery:0,...skill.movement}}
}

export function validateAttack(skill){
  for(const phase of ['windup','active','recovery','cooldown']){
    const time=skill[phase]
    if(!Number.isFinite(time)||time<0||(phase==='active' && !time))
      throw Error(skill.id+' '+phase+' requires '+(phase==='active'?'positive':'nonnegative')+' seconds')
    if(phase==='cooldown') continue
    const percent=skill.movement?.[phase]??0
    if(!Number.isFinite(percent)||percent<0||percent>100)
      throw Error(skill.id+' '+phase+' movement must be 0 to 100%')
  }
}

import {validatePositioning} from './positioning.js'

export function validate(data) {
  validatePositioning(data.positioning)
  function check(ok,field,value) {
    if (!ok) throw Error('content/arena.json | '+field+' invalid: '+JSON.stringify(value))
  }
  const positive = n => Number.isFinite(n) && n>0
  check(data.schemaVersion===2,'schemaVersion',data.schemaVersion)
  check(data.arena?.length===2 && data.arena.every(positive),'arena',data.arena)
  for(const key of ['friendlyDamage','friendlyInterrupt','playerStagger','enemyStagger'])
    check(typeof data.policy?.[key]==='boolean',key,data.policy?.[key])
  const maps={}
  for(const key of ['actors','abilities','effects','hitboxes','behaviors']){
    const map=maps[key]=Object.create(null)
    check(Array.isArray(data[key]),key,data[key])
    for(const row of data[key]){
      check(typeof row.id==='string' && /^[a-z_0-9]+$/.test(row.id) && !map[row.id],key+'.id',row.id)
      map[row.id]=row
    }
  }
  function numbers(row,fields,zero=false){
    for(const field of fields.split(' ')) check(positive(row[field]) || (zero && row[field]===0),row.id+'.'+field,row[field])
  }
  for(const a of data.actors){
    numbers(a,'hp radius speed')
    check(['knight','guardian'].includes(a.asset),a.id+'.asset',a.asset)
    check(['player','enemy'].includes(a.team),a.id+'.team',a.team)
    references(a,'abilities',maps.abilities)
    check(maps.behaviors[a.behavior],a.id+'.behavior',a.behavior)
  }
  function references(row,field,registry){
    const ids = row[field]
    check(Array.isArray(ids) && ids.length && new Set(ids).size===ids.length &&
      ids.every(id=>typeof id==='string' && registry[id]),row.id+'.'+field,ids)
  }
  for(const ability of data.abilities){
    validateAttack(ability)
    check(maps.hitboxes[ability.hitbox],ability.id+'.hitbox',ability.hitbox)
    references(ability,'effects',maps.effects)
  }
  for(const shape of data.hitboxes){
    numbers(shape,'range')
    check(['sector','circle'].includes(shape.type),shape.id+'.type',shape.type)
    if(shape.type==='sector') check(positive(shape.angle) && shape.angle<=360,shape.id+'.angle',shape.angle)
  }
  for(const effect of data.effects){
    switch(effect.type){
      case 'damage': numbers(effect,'damage'); break
      case 'push': numbers(effect,'speed'); break
      case 'stagger': numbers(effect,'duration'); break
      case 'periodicDamage':
        numbers(effect,'duration damage interval')
        check(effect.duration>=effect.interval,effect.id+'.duration',effect.duration)
        break
      default: check(false,effect.id+'.type',effect.type)
    }
  }
  for(const b of data.behaviors){
    if(b.positioning!==undefined && b.positioning!==false){
      check(b.positioning && typeof b.positioning==='object' && !Array.isArray(b.positioning),b.id+'.positioning',b.positioning)
      for(const field of Object.keys(b.positioning))
        check(['separation','strength','interval','tolerance'].includes(field),b.id+'.positioning',field)
      validatePositioning(b.positioning,true)
    }
    check(Array.isArray(b.rules) && b.rules.at(-1)?.join()==='always,wait',b.id+'.fallback',b.rules)
    for(const rule of b.rules) check(['readyInReach,attack','outsideReach,approach','always,wait'].includes(rule.join()),b.id+'.rules',rule)
  }
  check(data.spawns?.length>=2,'spawns',data.spawns)
  data.spawns.forEach(([id,x,z],i)=>{
    const a=maps.actors[id]
    check(a && Math.abs(x)+a.radius<=data.arena[0] && Math.abs(z)+a.radius<=data.arena[1] && Number.isFinite(x) && Number.isFinite(z),'spawn '+i,[id,x,z])
    for(const [other,u,v] of data.spawns.slice(0,i))
      check(Math.hypot(x-u,z-v)>=a.radius+maps.actors[other].radius,'overlap '+i,[id,x,z])
  })
  check(data.spawns.filter(([id])=>maps.actors[id].team==='player').length===1,'player count',data.spawns)
  return maps
}
