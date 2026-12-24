import {limits} from './positioning.js'
import {ticks,attackSettings} from './content.js'
const get=id=>document.getElementById(id)
function options(id,entries){
  const select=get(id)
  const previous=select.value
  select.replaceChildren(...entries.map(([value,label])=>new Option(label,value)))
  if(entries.some(([value])=>String(value)===previous)) select.value=previous
}

export function createLab(data,api){
  const panel=get('lab')
  let picking=false, roster='', inspector='', current
  const skill=()=>data.abilities.find(a=>a.id===get('skill').value)
  const selected=()=>Number(get('actor').value)
  const actor=()=>current.actors.find(a=>a.id===selected())
  const notify=text=>get('notice').textContent=text
  const spacingLabels={slotCount:'Combat slots',radius:'Slot radius (m)',separation:'Separation (m)',
    strength:'Separation strength',interval:'Recheck every (s)',tolerance:'Move tolerance (m)'}
  for(const [key,label] of Object.entries(spacingLabels)){
    const row=document.createElement('label')
    const input=document.createElement('input')
    input.id='spacing-'+key
    input.type='number'
    input.step=key==='slotCount'?1:0.01
    input.min=limits[key][0]
    input.max=limits[key][1]
    row.append(label,input)
    get('spacingFields').append(row)
  }
  function showSpacing(config){
    for(const key of Object.keys(spacingLabels)) get('spacing-'+key).value=config[key]
  }
  get('applySpacing').onclick=()=>{
    const value=Object.fromEntries(Object.keys(spacingLabels).map(key=>[key,get('spacing-'+key).valueAsNumber]))
    edit({type:'positioning',value})
  }
  get('resetSpacing').onclick=()=>{
    showSpacing(data.positioning)
    edit({type:'positioning',value:data.positioning})
  }
  for(const button of get('crowds').querySelectorAll('button')){
    button.onclick=()=>api.crowd(Number(button.textContent),current.positioning)
  }
  get('slots').onchange=get('goals').onchange=api.draw
  const policies={enemyStagger:'Foe stagger',playerStagger:'Player stagger',knockback:'Knockback',
    statuses:'Statuses',friendlyDamage:'Friendly damage',friendlyInterrupt:'Friendly stagger'}
  for(const [key,label] of Object.entries(policies)){
    const wrapper=document.createElement('label')
    const checkbox=document.createElement('input')
    checkbox.type='checkbox'
    checkbox.id=key
    checkbox.onchange=()=>edit({type:'policy',key,value:checkbox.checked})
    wrapper.append(checkbox,label)
    get('rules').append(wrapper)
  }
  options('foe',data.actors.filter(a=>a.team==='enemy').map(a=>[a.id,a.id]))
  function edit(command){
    notify('')
    try{
      api.debug(command)
      return true
    }catch(error){
      notify(error.message)
      return false
    }
  }
  function toggle(){
    picking=false
    panel.hidden=!panel.hidden
    document.body.classList.toggle('testing',!panel.hidden)
    api.resize()
    if(!panel.hidden) api.pause(true)
    edit({type:'lab',value:!panel.hidden})
  }
  get('openLab').onclick=get('closeLab').onclick=toggle
  get('play').onclick=()=>api.pause(!api.paused())
  get('step').onclick=()=>api.step(1)
  get('skip').onclick=()=>{
    const n=get('steps').valueAsNumber
    if(!Number.isInteger(n)||n<1||n>600) return notify('Choose 1 to 600 ticks')
    notify('')
    api.step(n)
  }
  get('ai').onchange=()=>edit({type:'ai',value:get('ai').checked})
  get('attacks').onchange=()=>edit({type:'attacks',value:get('attacks').checked})
  get('boxes').onchange=api.draw
  get('actor').onchange=()=>{inspector='';api.draw()}
  get('skill').onchange=()=>{refreshFields();api.draw()}
  get('try').onclick=()=>{
    if(!actor().hp) return notify('Restore HP first')
    notify('')
    api.step(1,{id:selected(),attack:true,abilityId:skill().id})
  }
  function override(key,value){
    edit({type:'edit',id:selected(),key,value})
  }
  get('heal').onclick=()=>override('hp',actor().maxHp)
  get('clean').onclick=()=>override('clear',0)
  get('burn').onclick=()=>override('burn',0)
  get('remove').onclick=()=>edit({type:'remove',id:selected()})
  get('empty').onclick=()=>edit({type:'remove'})
  get('spawn').onclick=()=>{
    if(edit({type:'spawn',key:get('foe').value,value:get('qty').valueAsNumber,
      x:get('sx').valueAsNumber,z:get('sz').valueAsNumber})){
      get('actor').value=current.actors.at(-1).id
      api.draw()
    }
  }
  get('pick').onclick=()=>{api.pause(true);picking=true;notify('Click the arena to set the group center')}
  function pick(point){
    if(panel.hidden || !api.paused()) return false
    if(picking){
      get('sx').value=point.x.toFixed(2)
      get('sz').value=point.z.toFixed(2)
      picking=false
      notify('')
    }else{
      const hit=current.actors.find(a=>a.hp && Math.hypot(a.x-point.x,a.z-point.z)<a.radius+.3)
      if(hit){get('actor').value=hit.id;api.draw()}
    }
    return true
  }
  const phases=['windup','active','recovery','cooldown']
  const grid=get('phaseGrid')
  function numeric(id,label,step,min,max){
    const input=document.createElement('input')
    input.type='number'
    input.id=id
    input.step=step
    input.min=min
    if(max!=null) input.max=max
    input.setAttribute('aria-label',label)
    input.oninput=()=>get('timingNote').textContent='Unapplied edits'
    grid.append(input)
  }
  for(const phase of phases){
    const label=document.createElement('label')
    label.textContent=phase[0].toUpperCase()+phase.slice(1)
    label.htmlFor=phase
    grid.append(label)
    numeric(phase,phase+' seconds',0.01,phase==='active'?0.01:0)
    if(phase!=='cooldown') numeric(phase+'Move',phase+' movement percent',5,0,100)
    else {
      const free=document.createElement('span')
      free.textContent='Free'
      grid.append(free)
    }
  }
  function showTiming(){
    const settings=current.attacksById[skill().id]
    for(const phase of phases){
      get(phase).value=settings[phase]
      if(phase!=='cooldown') get(phase+'Move').value=settings.movement[phase]
    }
    const duration=ticks(settings.windup)+ticks(settings.active)+ticks(settings.recovery)
    get('timingNote').textContent='Swing '+duration+' ticks ('+(duration/60).toFixed(2)+'s) + cooldown '+ticks(settings.cooldown)+' ticks'
  }
  function tune(value){
    if(edit({type:'attackSettings',key:skill().id,value})) showTiming()
  }
  get('applyTiming').onclick=()=>{
    const value={movement:{}}
    for(const phase of phases){
      value[phase]=get(phase).valueAsNumber
      if(phase!=='cooldown') value.movement[phase]=get(phase+'Move').valueAsNumber
    }
    tune(value)
  }
  get('defaultTiming').onclick=()=>tune(attackSettings(skill()))
  function refreshFields(){
    showTiming()
    const fields=[['hp','HP'],['speed','Speed (m/s)'],['face','Facing (deg)'],['range','Range (m)']]
    for(const id of skill().effects){
      const effect=current.effects.find(e=>e.id===id)
      fields.push(['effect:'+id,({damage:'Damage',stagger:'Stagger (s)',push:'Push (m/s)',periodicDamage:'Pulse damage'})[effect.type]])
    }
    options('field',fields)
    showValue()
  }
  function showValue(){
    const key=get('field').value
    const effect=current.effects.find(e=>'effect:'+e.id===key)
    const value=effect?(effect.damage??effect.speed??effect.duration):
      key==='range'?current.ranges[skill().hitbox]:key==='face'?actor().face*180/Math.PI:actor()[key]
    get('value').value=Number(value.toFixed(3))
  }
  get('field').onchange=showValue
  get('apply').onclick=()=>{
    const key=get('field').value, value=get('value').valueAsNumber
    if(key==='range') edit({type:key,key:skill().hitbox,value})
    else if(key.startsWith('effect:')) edit({type:'effect',key:key.slice(7),value})
    else override(key,value)
    showValue()
  }
  get('clearLog').onclick=()=>{api.events.length=0;log()}
  get('filter').oninput=log
  function log(){
    const filter=get('filter').value.toLowerCase()
    get('log').textContent=api.events.slice().reverse().map(e=>[
      e.tick,'#'+e.id,e.type,e.target!=null?'-> #'+e.target:'',e.by!=null?'by #'+e.by:'',
      e.execution?'swing '+e.execution:'',e.damage!=null?e.damage+' dmg':'',e.reason||e.phase||e.ability||e.key||''
    ].filter(x=>x!=='').join(' ')).filter(line=>line.toLowerCase().includes(filter)).join('\n')||'No events'
  }
  function update(view){
    if(panel.hidden) return {}
    current=view
    const ids=view.actors.map(a=>a.id+':'+a.definition).join()
    if(ids!==roster){
      roster=ids
      options('actor',view.actors.map(a=>[a.id,'#'+a.id+' '+a.definition]))
    }
    const a=actor()
    if(inspector!==a.id+':'+a.definition){
      inspector=a.id+':'+a.definition
      options('skill',a.abilities.map(id=>[id,id]))
      refreshFields()
    }
    get('tick').textContent='T '+view.tick
    get('play').textContent=api.paused()?'Run':'Pause'
    get('ai').checked=view.ai
    get('attacks').checked=view.attacks
    for(const key of Object.keys(policies)) get(key).checked=view.policy[key]
    get('stats').textContent=[
      a.phase+' '+a.remaining+'t   HP '+a.hp+'/'+a.maxHp+'   Speed '+a.speed,
      'XZ '+a.x.toFixed(2)+', '+a.z.toFixed(2)+'   Facing '+Math.round(a.face*180/Math.PI)+' deg',
      'Target '+(a.target==null?'-':'#'+a.target)+'   '+a.reason,
      'Cooldown '+a.cooldowns[skill().id]+'t   Hit '+(a.execution?.victims.join(',')||'-'),
      ...(get('spacing').open && a.team==='enemy'?['Slot '+(a.plan?.slot??'free')+' / '+(a.plan?.goal?'moving':'no destination')]:[]),
      'Status '+(a.statuses.map(s=>s.id+' '+(s.end-view.tick)+'t').join()||'-')
    ].join('\n')
    log()
    return {slots:get('slots').checked,goals:get('goals').checked,selected:a.id,ability:skill().id,boxes:get('boxes').checked}
  }
  function reset(){
    showSpacing(data.positioning)
    inspector=roster=''
    picking=false
    get('rate').value='1'
    get('vfx').checked=true
    notify('')
  }
  return {toggle,pick,update,reset,showSpacing,open:()=>!panel.hidden,rate:()=>panel.hidden?1:Number(get('rate').value)}
}

