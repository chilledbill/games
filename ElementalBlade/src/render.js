import {ticks} from './content.js'
import * as T from '../node_modules/three/build/three.module.js'

export function createScene(data){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
  document.body.prepend(renderer.domElement)
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,100)
  camera.position.set(0,24,14); camera.lookAt(0,0,0)
  const [w,h]=data.arena
  function resize(){
    const width=innerWidth-(document.querySelector('#lab')?.offsetWidth||0)
    const aspect=width/innerHeight, half=Math.max(h*.865+2.45,(w+1.6)/aspect)
    Object.assign(camera,{top:half,bottom:-half,left:-half*aspect,right:half*aspect})
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6)); renderer.setSize(width,innerHeight)
  }
  resize(); window.addEventListener('resize',resize)
  const ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0)
  function aim(x,y){
    ray.setFromCamera({x:x/renderer.domElement.clientWidth*2-1,y:1-y/innerHeight*2},camera)
    return ray.ray.intersectPlane(ground,new T.Vector3())
  }
  scene.add(new T.HemisphereLight(0xd4efff,0x7482ac,1.7))
  const sun=new T.DirectionalLight(0xffecd4,2.2)
  sun.position.set(-5,10,4); scene.add(sun)
  const materials=new Map()
  function mesh(parent,geometry,color,x,y,z,flat=false,opacity=1){
    const key=[color,flat,opacity].join()
    if(!materials.has(key)){
      const options={color,transparent:opacity<1,opacity,depthWrite:opacity===1,side:T.DoubleSide}
      materials.set(key,flat?new T.MeshBasicMaterial(options):new T.MeshStandardMaterial({...options,flatShading:true}))
    }
    const m=new T.Mesh(geometry,materials.get(key))
    parent.add(m);m.position.set(x,y,z);return m
  }
  const cube=new T.BoxGeometry(),gem=new T.OctahedronGeometry()
  function box(p,c,x,y,z,s,t,u,flat=false){
    const m=mesh(p,cube,c,x,y,z,flat);m.scale.set(s,t,u);return m
  }
  function ring(p,c,r,width,y,opacity=1,arc=2*Math.PI){
    const m=mesh(p,new T.RingGeometry(r-width,r,80,1,-Math.PI/2-arc/2,arc),c,0,y,0,true,opacity)
    m.rotation.x=-Math.PI/2;return m
  }
  const brass=0xd7a968,aqua=0x57fff3,red=0xff705f,ink=0x142437
  box(scene,0x142539,0,-.56,0,w*2+.55,.8,h*2+.55)
  for(let i=0;i<12;i++)for(let j=0;j<8;j++){
    const tint=[0x34495b,0x374d60,0x354c5f,0x32485c][(i*i+3*j+i*j)%4]
    box(scene,tint,((i+.5)/6-1)*w,-.11,((j+.5)/4-1)*h,w/6-.016,.22,h/4-.016)
  }
  for(const sign of [-1,1]){
    for(const inset of [.12,.26]){
      box(scene,brass,0,.009,sign*(h-inset),2*(w-inset),.012,.027)
      box(scene,brass,sign*(w-inset),.009,0,.027,.012,2*(h-inset))
    }
    for(let i=-4;i<=4;i++)box(scene,0x283e52,i*w/5,-.18,sign*(h+.18),w/5-.04,.47,.35)
    for(let i=-2;i<=2;i++)box(scene,0x283e52,sign*(w+.18),-.18,i*h/3,.35,.47,h/3-.04)
  }
  for(const r of [1,1.13,3.24,3.35,3.75])ring(scene,0xffd18a,r,.025,.021,.42)
  for(let i=0;i<48;i++){
    const g=new T.Group();scene.add(g);g.rotation.y=i*Math.PI/24
    box(g,0x98876e,0,.023,3.54,.036,.01,i%3?.11:.29)
    if(i%6===0){
      const m=mesh(g,gem,0x927f63,0,.024,2,true,.53)
      m.scale.set(.33,.001,i%12? .74:1.2)
    }
  }
  for(const x of [-1,1])for(const z of [-1,1]){
    const g=new T.Group();scene.add(g);g.position.set(x*(w+.02),0,z*(h+.03))
    for(const [height,size,color] of [[0,1.23,ink],[.26,1.09,brass],[.4,1,0x364a66],[.58,.89,ink]])
      box(g,color,0,height,0,size,.2,size).rotation.y=Math.PI/4
    for(let i=-1;i<=1;i++){
      const m=mesh(g,gem,i===0?0x53eef5:0x1999ba,i*.31,1.11,0)
      m.scale.set(.28,i?.52:.93,.28);m.rotation.z=-i*.37
    }
    const light=new T.PointLight(0x15ebff,8,4);g.add(light);light.position.y=1.4
  }
  const skills=Object.fromEntries(data.abilities.map(a=>[a.id,a]))
  function character(a){
    const root=new T.Group(),body=new T.Group(),hero=a.asset==='knight',color=hero?aqua:red
    scene.add(root); root.add(body)
    ring(root,0x061223,.63,.63,.035,.54)
    ring(root,color,.65,.034,.045)
    if(hero){
      for(const s of [-1,1]){
        box(body,ink,s*.18,.24,0,.25,.48,.31)
        box(body,0xffdda0,s*.36,.88,0,.26,.3,.39).rotation.z=-s*.23
      }
      box(body,0x228fa3,0,.71,0,.56,.62,.4)
      box(body,0x12c5ce,0,.65,-.41,.62,.08,.99).rotation.x=-.79
      box(body,0xfff5d5,0,1.23,0,.54,.54,.53)
      box(body,ink,0,1.22,.27,.49,.16,.08)
      box(body,aqua,0,1.22,.32,.35,.04,.03,true)
      box(body,0x17a8b1,0,1.55,-.17,.14,.2,.63)
      box(body,brass,-.49,.78,.41,.49,.14,.1)
      box(body,0xcbffff,-.49,.78,.99,.14,.09,1.14,true)
      box(body,aqua,-.58,.78,1,.055,.1,1.16,true)
      mesh(root,new T.ConeGeometry(.13,.28,3),aqua,0,.07,.82,true).rotation.x=Math.PI/2
    }else{
      const shell=mesh(body,gem,0x815364,0,.84,0);shell.scale.set(.75,.88,.68)
      for(const s of [-1,1]){
        const fist=mesh(body,gem,0x422e46,s*.52,.72,.15);fist.scale.set(.32,.51,.37)
        box(body,red,s*.53,.85,.16,.09,.08,.59,true)
        mesh(body,new T.ConeGeometry(.17,.62,4),brass,s*.31,1.4,0).rotation.z=-s*.5
      }
      box(body,ink,0,1,.4,.59,.43,.27)
      box(body,red,0,1,.55,.45,.09,.04,true)
      mesh(body,gem,red,0,1.53,0,true).scale.set(.18,.31,.18)
    }
    const bar=new T.Group();root.add(bar);bar.position.set(0,1.99,0)
    box(bar,ink,0,0,0,1.13,.11,.11)
    const hp=box(bar,color,0,.04,.04,1,.085,.085,true)
    bar.visible=!hero
    const zones=new Map()
    for(const id of a.abilities){
      const shape=data.hitboxes.find(item=>item.id===skills[id].hitbox)
      const arc=(shape.type==='circle'?360:shape.angle)*Math.PI/180
      const group=new T.Group()
      root.add(group)
      const warning=ring(group,color,1,1,.065,.27,arc)
      const edge=ring(group,color,1,.025,.071,.95,arc)
      const slash=ring(group,hero?0xdfffff:0xffc291,1,.17,.29,.88,arc)
      const guides=new T.Group()
      group.add(guides)
      if(shape.type==='sector'){
        for(const sign of [-1,1]){
          const side=new T.Group()
          guides.add(side)
          side.rotation.y=sign*arc/2
          box(side,color,0,.075,.5,.009,.01,1,true)
        }
      }
      zones.set(id,{group,warning,edge,slash,guides})
    }
    const debug=new T.Group()
    root.add(debug)
    ring(debug,0xffef61,a.radius,.026,.1)
    box(debug,0xffef61,0,.12,.54,.028,.02,1.08,true)
    const reach=ring(root,0x99bdfc,1,.009,.055,.75)
    const selected=ring(root,0xffffff,.78,.036,.06)
    const stun=ring(root,0xffdd77,.42,.055,1.83)
    const burst=ring(root,hero?red:0xfff7ba,1,.095,.45,.93)
    function update(a,tick,options){
      const id=a.execution?.abilityId??(a.id===options.selected && options.ability || a.abilities[0])
      const skill=skills[id]??skills[a.abilities[0]]
      debug.visible=!!options.boxes
      selected.visible=a.id===options.selected
      reach.visible=selected.visible && debug.visible && a.team==='enemy'
      reach.scale.setScalar(options.ranges[skill.hitbox]+options.playerRadius*.55)
      for(const [key,zone] of zones){
        const telegraph=a.phase==='windup'||a.phase==='active'
        zone.group.visible=key===skill.id && (telegraph||debug.visible)
        const range=options.ranges[skills[key].hitbox]
        zone.group.scale.set(range,1,range)
        zone.guides.visible=debug.visible
        zone.warning.visible=telegraph
        zone.slash.visible=a.phase==='active'
      }
      const age=tick-(flashes.get(a.id)??-100)
      burst.visible=age<10
      burst.scale.setScalar(.45+age*.068)
      root.visible=a.hp>0; root.position.set(a.x,0,a.z); root.rotation.y=a.face
      bar.rotation.y=-a.face;hp.scale.x=a.hp/a.maxHp; hp.position.x=(hp.scale.x-1)/2
      stun.visible=a.phase==='stagger'
      body.scale.y=stun.visible?.64:a.phase==='windup'?1.17:1
      body.rotation.y=a.phase==='active'?1.12-2.24*a.remaining/ticks(a.execution.settings.active):a.phase==='windup'?-1:0
    }
    function dispose(){
      scene.remove(root)
      root.traverse(child=>{
        if(child.geometry && child.geometry!==cube && child.geometry!==gem) child.geometry.dispose()
      })
    }
    return {update,dispose,definition:a.definition}
  }
  const flashes=new Map()
  function impact(events,reset=false){
    if(reset) flashes.clear()
    for(const e of events){
      if(e.type==="hit") flashes.set(e.target,e.tick)
      if(e.type==="burn") flashes.set(e.id,e.tick)
    }
  }
  // Pool debug geometry so toggling overlays and respawning groups does not
  // allocate new GPU buffers on every draw.
  const markers=[], routes=[]
  function drawPositioning(view,options){
    for(const group of [...markers,...routes]) group.visible=false
    if(options.slots){
      const taken=new Set(view.actors.map(a=>a.plan?.slot))
      view.slots.forEach((point,index)=>{
        if(!markers[index]){
          const group=new T.Group()
          scene.add(group)
          ring(group,0x70bbff,.22,.045,.13)
          ring(group,0xffc056,.24,.085,.13)
          markers.push(group)
        }
        const marker=markers[index]
        marker.visible=true
        marker.position.set(point.x,0,point.z)
        marker.children[0].visible=!taken.has(index)
        marker.children[1].visible=taken.has(index)
      })
    }
    if(!options.goals) return
    let index=0
    for(const actor of view.actors){
      const goal=actor.plan?.goal
      if(!goal) continue
      if(!routes[index]){
        const group=new T.Group()
        scene.add(group)
        box(group,0x64ffca,0,.15,0,.035,.018,1,true)
        ring(group,0x64ffca,.115,.09,.15)
        routes.push(group)
      }
      const group=routes[index++]
      const length=Math.hypot(goal.x-actor.x,goal.z-actor.z)
      group.visible=true
      group.position.set(actor.x,0,actor.z)
      group.rotation.y=Math.atan2(goal.x-actor.x,goal.z-actor.z)
      group.children[0].scale.z=length
      group.children[0].position.z=length/2
      group.children[1].position.z=length
    }
  }
  const presenters=new Map()
  function draw(view,options={}){
    const active=new Set(view.actors.filter(a=>a.hp).map(a=>a.id))
    for(const [id,presenter] of presenters){
      if(active.has(id)) continue
      presenter.dispose()
      presenters.delete(id)
      flashes.delete(id)
    }
    const playerRadius=view.actors.find(a=>a.id===view.playerId).radius
    for(const actor of view.actors){
      if(!actor.hp) continue
      let presenter=presenters.get(actor.id)
      if(presenter?.definition!==actor.definition){
        presenter?.dispose()
        presenter=character(actor)
        presenters.set(actor.id,presenter)
      }
      presenter.update(actor,view.tick,{...options,ranges:view.ranges,playerRadius})
    }
    drawPositioning(view,options)
    renderer.render(scene,camera)
  }
  return {aim,draw,impact,resize,canvas:renderer.domElement}
}
