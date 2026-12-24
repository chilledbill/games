import {createSimulation,clock} from './sim.js'
import {createScene} from './render.js'
import {createLab} from './lab.js'
const data=await (await fetch('content/arena.json')).json()
const $=selector=>document.querySelector(selector)
const scene=createScene(data),keys=new Set(),history=[]
let crowdSize=0
let sim,view,count=3,paused=false,started=false,pointer=null,click=false,held=false,last=0
const lab=createLab(data,{
  crowd(n,positioning){
    crowdSize=n
    document.querySelector('#counts .selected')?.classList.remove('selected')
    reset()
    sim.debug({type:'positioning',value:positioning})
    lab.showSpacing(positioning)
    draw()
  },
  draw, pause, paused:()=>paused, events:history, resize:scene.resize,
  debug(command){record(sim.debug(command));draw()},
  step(n,attempt){
    pause(true)
    if(attempt) sim.enqueue(attempt)
    for(let i=0;i<n;i++) record(sim.step())
    draw()
  }
})
function draw(){
  view=sim.getView()
  const defeated=view.result==='Defeated'
  const hero=view.actors.find(a=>a.id===view.playerId)
  $('#hp').textContent=hero.hp+' / '+hero.maxHp
  $('#fill').style.width=100*hero.hp/hero.maxHp+'%'
  $('#left').textContent=view.actors.filter(a=>a.team==='enemy'&&a.hp).length+' / '+(crowdSize||count)+' remaining'
  $('main').hidden=(!paused||lab.open())&&!view.result
  $('h2').textContent=defeated?'Game Over':view.result||'Paused'
  $('main').classList.toggle('defeat',defeated)
  $('#status').classList.toggle('critical',hero.hp>0 && hero.hp<=hero.maxHp*.15)
  $('#summary').hidden=!defeated
  if(defeated){
    clear()
    const foes=view.actors.filter(a=>a.team==='enemy' && a.hp>0).length
    $('#summary').textContent='0 HP   /   '+(view.tick/60).toFixed(1)+'s survived   /   '+foes+' '+(foes===1?'foe':'foes')+' left'
  }
  $('#again').textContent=defeated?'Retry fight  [R]':view.result?'Fight again [R]':'Resume [P]'
  $('#prompt').hidden=started||paused||!!view.result
  scene.draw(view,lab.update(view))
}
function clear(){keys.clear();held=click=false;last=0}
function reset(){
  clear();scene.impact([] ,true);history.length=0;started=paused=false;pointer=null
  let remaining=count
  const spawns=data.spawns.filter(([id])=>data.actors.find(a=>a.id===id).team==='player'||remaining-->0)
  if(crowdSize){
    const hero=spawns.find(([id])=>data.actors.find(a=>a.id===id).team==='player')
    const foe=data.actors.find(a=>a.team==='enemy')
    spawns.length=0
    spawns.push([hero[0],0,1.5])
    for(let i=0;i<crowdSize;i++) spawns.push([foe.id,(i-(crowdSize-1)/2)*(2*foe.radius+.09),-3])
  }
  sim=createSimulation({...data,spawns})
  lab.reset()
  if(lab.open()){sim.debug({type:'lab',value:true});paused=true}
  advance=clock(playTick)
  draw()
}
function pause(value=!paused){
  if(view.result)return
  paused=value; if(!paused) started=true
  clear();draw()
}
$('#reset').onclick=reset
function retry(){
  reset()
  pause(false)
}
$('#again').onclick=()=>view.result?retry():pause()
for(const button of document.querySelectorAll('#counts button')){
  button.onclick=()=>{
    crowdSize=0;$('#counts .selected')?.classList.remove('selected');button.classList.add('selected')
    count=Number(button.textContent);reset()
  }
}
addEventListener('keydown',e=>{
  if(e.repeat)return
  if(e.code==='KeyL')return lab.toggle()
  if(view.result && (e.code==='KeyR'||e.code==='Enter') && !e.target.matches('input,select')){
    e.preventDefault()
    return retry()
  }
  if(e.code==='KeyR')return reset()
  if(e.code==='KeyP'||e.code==='Escape')return pause()
  if(e.target.matches('input,select'))return
  if(!['KeyW','KeyA','KeyS','KeyD','Space'].includes(e.code))return
  e.preventDefault()
  if(paused||view.result)return
  keys.add(e.code);started=true
  if(e.code==='Space')click=true
  else if(!held) pointer=null
})
addEventListener('keyup',e=>keys.delete(e.code))
scene.canvas.onpointermove=e=>pointer=scene.aim(e.clientX,e.clientY)
scene.canvas.onpointerdown=e=>{
  document.activeElement.blur()
  if(e.button || lab.pick(scene.aim(e.clientX,e.clientY)) || paused || view.result)return
  pointer=scene.aim(e.clientX,e.clientY);click=held=started=true
}
addEventListener('pointerup',()=>held=false)
addEventListener('blur',()=>{if(started&&!paused&&!view.result)pause();else clear()})
let advance
function playTick(){
  if(view.result) return
  const hero=view.actors.find(a=>a.id===view.playerId)
  const x=keys.has('KeyD')-keys.has('KeyA'),z=keys.has('KeyS')-keys.has('KeyW')
  const attack=(held||click||keys.has('Space')) && !hero.execution
  sim.enqueue({x,z,attack,face:pointer?Math.atan2(pointer.x-hero.x,pointer.z-hero.z):undefined})
  click=false
  record(sim.step())
  view=sim.getView()
}
function record(events){
  if(!lab.open()||$('#vfx').checked) scene.impact(events)
  history.push(...events)
  if(history.length>200) history.splice(0,history.length-200)
}
window.blade={inspect:()=>sim.getView(),events:()=>history.map(e=>({...e}))}
function frame(now){
  requestAnimationFrame(frame)
  if(started&&!paused&&!view.result){
    advance(last?(now-last)/1000*lab.rate():0)
    draw()
  }
  last=paused||view.result?0:now
}
addEventListener('resize',draw)
reset();requestAnimationFrame(frame)
