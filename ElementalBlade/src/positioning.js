// All geometry is in simulation metres. Slot indices are relative to a target,
// independent of its facing. Reservations grant no permission to attack.
export const limits = {
  slotCount:[1,32], radius:[0.5,8], separation:[0,4],
  strength:[0,5], interval:[0.05,3], tolerance:[0.01,0.6]
}

export function validatePositioning(config, partial=false){
  for(const [key,[min,max]] of Object.entries(limits)){
    if(partial && !Object.hasOwn(config,key)) continue
    const value=config?.[key]
    if(!Number.isFinite(value) || value<min || value>max ||
       (key==='slotCount' && !Number.isInteger(value)))
      throw Error(key+' must be '+min+' to '+max)
  }
}

const tau=2*Math.PI
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const angle=(center,point)=>Math.atan2(point.z-center.z,point.x-center.x)
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
const polar=(center,r,theta)=>({x:center.x+r*Math.cos(theta),z:center.z+r*Math.sin(theta)})
function fit(point,radius,arena){
  const x=arena[0]-radius, z=arena[1]-radius
  return {x:Math.max(-x,Math.min(x,point.x)),z:Math.max(-z,Math.min(z,point.z))}
}
const inside=(point,r,arena)=>Math.abs(point.x)+r<=arena[0] && Math.abs(point.z)+r<=arena[1]

export function slotPoints(target,config){
  return Array.from({length:config.slotCount},(_,index)=>
    polar(target,config.radius,index*tau/config.slotCount-Math.PI/2))
}

function blocked(actor,goal,allies){
  const dx=goal.x-actor.x, dz=goal.z-actor.z
  const lengthSquared=dx*dx+dz*dz
  if(!lengthSquared) return false
  return allies.some(other=>{
    const t=((other.x-actor.x)*dx+(other.z-actor.z)*dz)/lengthSquared
    if(t<=0) return false
    const closest={x:actor.x+dx*Math.min(1,t),z:actor.z+dz*Math.min(1,t)}
    return distance(closest,other)<actor.radius+other.radius+.02
  })
}

// Sample gaps between occupied lanes, including spaces that have no slot.
// Once a detour starts, prefer that side until the lane opens or the target moves.
function findOpening(actor,target,peers,reach,arena){
  const bearing=angle(target,actor)
  const plan=actor.plan
  let best=null, cost=Infinity
  for(let i=0;i<72;i++){
    const theta=i*tau/72
    const point=polar(target,reach-.02,theta)
    if(!inside(point,actor.radius,arena)) continue
    if(peers.some(p=>distance(point,p)<actor.radius+p.radius+.015)) continue
    const turn=delta(theta,bearing)
    const score=Math.abs(turn)+(Math.sign(turn)===plan.side?0:.24)
    if(score<cost){best=theta;cost=score}
  }
  return best
}

function reserve(actor,target,peers,points,arena,config,tick){
  const plan=actor.plan
  const bearing=angle(target,actor)
  const occupied=new Set(peers.filter(a=>a.plan?.target===target.id).map(a=>a.plan.slot))
  let best=null, cost=Infinity
  for(const [index,point] of points.entries()){
    if(occupied.has(index) || !inside(point,actor.radius,arena)) continue
    const gap=Math.abs(delta(angle(target,point),bearing))
    // Keep the current route unless a materially cheaper approach opens up.
    const score=gap*config.radius + (blocked(actor,point,peers)?1.35:0)
      -(index===plan.slot?0.65:0)
    if(score<cost){cost=score; best=index}
  }
  plan.goal=null
  plan.slot=best
  plan.detour=null
  plan.nextCheck=tick+Math.round(config.interval*60)
  plan.anchor={x:target.x,z:target.z}
  plan.last={x:actor.x,z:actor.z}
  plan.reviews++
}

// Only approaching actors steer. Stopped or committed neighbours are obstacles,
// never recipients of a separation force.
function steer(actor,goal,peers,config,arena){
  const plan=actor.plan
  const length=distance(actor,goal)
  if(length<config.tolerance) return null
  let x=(goal.x-actor.x)/length, z=(goal.z-actor.z)/length
  for(const peer of peers){
    const d=distance(actor,peer)
    if(!d || d>=config.separation) continue
    const weight=Math.min(1,length/.55)*config.strength*(config.separation-d)/Math.max(.1,config.separation-actor.radius-peer.radius)
    x+=(actor.x-peer.x)/d*weight
    z+=(actor.z-peer.z)/d*weight
  }
  if(Math.hypot(x,z)<.06) return null
  const desired=Math.atan2(z,x)
  const step=actor.speed/60
  const side=plan.side
  // Search short clear headings, preferring the previous passing side.
  for(const offset of [0,.38,-.38,.77,-.77,1.18,-1.18,1.55,-1.55,1.8,-1.8]){
    const theta=desired+offset*side
    const next=polar(actor,step,theta)
    if(!inside(next,actor.radius,arena)) continue
    if(peers.some(peer=>{
      const d=distance(actor,peer)
      const clearance=actor.radius+peer.radius
      return distance(next,peer)<Math.min(d,clearance+(peer.plan?.goal ? step : .012))-1e-7
    })) continue
    const heading={x:Math.cos(theta),z:Math.sin(theta)}
    // Avoid left-right corrections against a neighbour that cannot give way.
    if(plan.flanking && heading.x*actor.vx+heading.z*actor.vz<-.3*actor.speed){
      plan.yieldUntil=plan.nextCheck
      return null
    }
    return heading
  }
  return null
}

export function createPositioning(data,defs){
  const config=data.positioning
  const profile=actor=>defs.behaviors[defs.actors[actor.definition].behavior].positioning
  function clear(actors){
    for(const actor of actors) actor.plan=null
  }
  function prepare(live,tick){
    const seekers=live.filter(actor=>actor.team==='enemy' && profile(actor) && actor.target!=null)
    // Allocate closest first, using stable IDs for equal distances.
    const targets=new Map(live.map(a=>[a.id,a]))
    const rings=new Map()
    for(const actor of seekers){
      const target=targets.get(actor.target)
      if(!target || actor.phase==='stagger'){actor.plan=null;continue}
      if(!rings.has(target.id)) rings.set(target.id,slotPoints(target,config))
      if(actor.plan?.target!==target.id){
        actor.plan={target:target.id,slot:null,side:actor.id%2?1:-1,nextCheck:0,reviews:0,goal:null}
      }
    }
    for(const actor of seekers) if(actor.plan) actor.plan.now=tick
    const ready=seekers.filter(a=>a.plan && !a.execution && tick>=a.plan.nextCheck)
    ready.sort((a,b)=>distance(a,targets.get(a.target))-distance(b,targets.get(b.target)) || a.id-b.id)
    for(const actor of ready){
      const target=targets.get(actor.target), plan=actor.plan
      const peers=live.filter(other=>other!==actor && other.team===actor.team)
      const points=rings.get(target.id)
      const params={...config,...profile(actor)}
      const mustReview=plan.slot===null || !inside(points[plan.slot],actor.radius,data.arena) ||
        distance(target,plan.anchor)>Math.max(.55,params.tolerance*3) ||
        (plan.goal && distance(actor,plan.last)<params.tolerance)
      if(plan.detour && (plan.detour.angle===null || distance(target,plan.detour.anchor)>.45 ||
          distance(actor,plan.last)<params.tolerance)) plan.detour=null
      if(mustReview) reserve(actor,target,peers,points,data.arena,params,tick)
      else{
        plan.nextCheck=tick+Math.round(params.interval*60)
        plan.last={x:actor.x,z:actor.z}
      }
    }
  }

  function approach(actor,target,live,reach){
    const plan=actor.plan
    const params={...config,...profile(actor)}
    const peers=live.filter(a=>a!==actor && a.team===actor.team)
    const d=distance(actor,target)
    const bearing=angle(target,actor)
    // Keep a world-space waypoint until reached, blocked or the target moves.
    const moved=plan.origin && distance(plan.origin,target)>params.tolerance
    const close=d<reach+.45
    const nearby=peers.filter(p=>distance(actor,p)<actor.radius+p.radius+.65)
    const obstructed=blocked(actor,polar(target,reach-.025,bearing),nearby)
    if(!moved && plan.yieldUntil>plan.now && obstructed){
      actor.reason='hold space'
      return {x:0,z:0}
    }
    if(plan.goal && !moved && plan.flanking===obstructed && plan.close===close &&
       distance(actor,plan.goal)>params.tolerance && !blocked(actor,plan.goal,nearby)){
      return follow(actor,peers,params)
    }
    plan.origin={x:target.x,z:target.z}
    plan.close=close
    plan.flanking=obstructed
    const preferred=plan.slot===null?bearing:plan.slot*tau/config.slotCount-Math.PI/2
    const turn=delta(preferred,bearing)
    const radius=Math.max(0,Math.min(config.radius,reach-params.tolerance))
    if(!obstructed) plan.detour=null
    // A free attack lane beats an assigned point on the far side.
    // Larger rings can stage an approach outside attack range. Once inside
    // the ring, keep closing instead of orbiting the player.
    const staging=config.radius>reach && d>config.radius+params.tolerance
    const approachRadius=staging ? config.radius : radius
    let goal=polar(target,approachRadius,bearing+Math.sign(turn)*Math.min(.52,Math.abs(turn)))
    if(obstructed){
      if(!plan.detour){
        const opening=findOpening(actor,target,peers,reach,data.arena)
        plan.detour={angle:opening,anchor:{x:target.x,z:target.z}}
        if(opening!==null) plan.side=Math.sign(delta(opening,bearing)) || plan.side
      }
      if(plan.detour.angle===null && (d<reach+actor.radius*2.5 ||
          nearby.some(p=>distance(p,actor)<actor.radius+p.radius+params.tolerance*2))){
        actor.reason='hold space'
        plan.goal=null
        return {x:0,z:0}
      }
      const gap=plan.detour.angle===null ? .64 : Math.abs(delta(plan.detour.angle,bearing))
      const flankRadius=Math.max(reach+.25,Math.min(d,reach+actor.radius*2))
      goal=gap<.22?fit(polar(target,radius,plan.detour.angle),actor.radius,data.arena):
        polar(target,flankRadius,bearing+plan.side*Math.min(.64,gap))
      if(!inside(goal,actor.radius,data.arena)){
        plan.side*=-1
        plan.detour=null
        goal=polar(target,flankRadius,bearing+plan.side*.64)
      }
    }else if(d<reach+.45 || !inside(goal,actor.radius,data.arena)){
      goal=polar(target,radius,bearing)
    }
    plan.goal=fit(goal,actor.radius,data.arena)
    return follow(actor,peers,params)
  }
  function follow(actor,peers,params){
    const direction=steer(actor,actor.plan.goal,peers,params,data.arena)
    actor.reason=direction?(actor.plan.flanking?'flank':'approach'):'hold space'
    return direction??{x:0,z:0}
  }
  return {prepare,approach,clear}
}
