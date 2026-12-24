export function moveActors(live,arena){
  for(const actor of live){
    actor.x += (actor.vx + actor.kx)/60
    actor.z += (actor.vz + actor.kz)/60
    actor.kx *= 0.85
    actor.kz *= 0.85
  }
  separate(live,arena)
}

const clamp = (value,limit)=>Math.max(-limit,Math.min(limit,value))

function separate(live,[w,h]){
  for(let pass=0;pass<6;pass++){
    for(let i=0;i<live.length;i++){
      const a=live[i]
      for(let j=i+1;j<live.length;j++){
        const b=live[j],x=b.x-a.x,z=b.z-a.z,d=Math.hypot(x,z)
        const overlap=(a.radius+b.radius-d)/2
        if(overlap<=0) continue
        const dx=d?x/d*overlap:overlap,dz=d?z/d*overlap:0
        a.x-=dx; a.z-=dz; b.x+=dx; b.z+=dz
      }
    }
    for(const a of live){
      a.x=clamp(a.x,w-a.radius); a.z=clamp(a.z,h-a.radius)
    }
  }
}


