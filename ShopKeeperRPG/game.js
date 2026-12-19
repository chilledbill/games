function engine(data){
 const {items,people,routes,capacity,fee}=data
 const keys=Object.keys
 const requireRule=(ok,msg='Invalid action')=>{if(!ok)throw Error(msg)}
 const mapItems=f=>Object.fromEntries(keys(items).map(k=>[k,f(items[k])]))
 const total=obj=>Object.values(obj).reduce((a,b)=>a+b,0)
 const used=s=>total(s.stock)+total(s.orders)
 function start(seed=17){
  requireRule(Number.isInteger(seed)&&seed>=0&&seed<=4294967295,'Invalid seed')
  return {version:data.version,seed,rng:seed,day:1,gold:70,opening:70,sales:0,rep:0,
   stock:mapItems(i=>i.stock),prices:mapItems(i=>i.price),orders:mapItems(()=>0),display:['blade','tonic','pick'],
   heroes:people.map(p=>({...p,gear:{},xp:0,worn:false,rest:false,trip:null})),
   queue:[0,'blade',1,'tonic',2],crate:[],sold:false,known:[],reports:[],history:[],log:['Day 1 · The doors open.'],won:false}
 }
 function roll(s){s.rng=(1664525*s.rng+1013904223)>>>0;return s.rng%3-1}
 const market=s=>(s.day-1)%7
 function cost(s,k){
  const i=items[k]
  return i.cost-(market(s)===1&&i.vendor==='Fern & Co.'?2:market(s)===3&&i.vendor==='Oak Forge'?3:0)
 }
 function budget(s){
  const k=s.queue[0]
  if(typeof k==='number')return 30+Math.min(10,s.heroes[k].xp)
  const bonus=['blade',null,'pick',null,'ward','cloak'][market(s)]===k?[4,0,5,0,5,6][market(s)]:0
  return items[k].price+bonus+(market(s)===6?5:0)
 }
 function readiness(s,h,id){
  const r=routes[id],gear=Object.values(h.gear)
  const match=gear.filter(k=>items[k].tag===r.threat)
  const power=2+Math.min(5,Math.floor(h.xp/2))
  const equip=gear.length+match.reduce((n,k)=>n+(k==='silver'?5:3),0)
  const tip=Number(s.known.includes(id)),wear=Number(h.worn)*2
  const score=power+equip+tip-wear
  return {score,reason:'Skill '+power+' + gear '+equip+(match.length?' (counters '+r.threat+')':' (no '+r.threat+' counter)')+(tip?' + tip 1':'')+(wear?' − wear 2':'')}
 }
 function resolve(s,h){
  const {id,paid}=h.trip,r=routes[id],{score,reason}=readiness(s,h,id)
  const luck=roll(s),margin=score+luck-r.difficulty
  let result=margin>=0?'Success':margin===-1?'Partial success':margin===-2?'Retreat':'Injury'
  h.xp+=margin>=0?2:1
  h.rest=margin<-2
  h.worn=margin<0
  delete h.gear.Supply
  if(margin>=0){
   h.trust++
   if(paid){
    if(used(s)<capacity)s.stock[r.loot]++
    else s.crate.push(r.loot)
    result+=' · received '+items[r.loot].name
    if(id==='peak')s.won=true
   }
   if(h.goal===id)h.goal={road:'mine',mine:'crypt',crypt:'peak',peak:'peak'}[id]
  }else if(margin===-1&&paid){s.gold+=3;result+=' · 3g recovered'}
  if(!s.known.includes(id))s.known.push(id)
  h.trip=null
  s.reports.push(h.name+' · '+r.name+' · '+result+'. '+reason+' · luck '+luck+' vs '+r.difficulty+'. '+r.tip+(h.rest?' Resting today.':''))
 }
 function advance(s){
  requireRule(!s.queue.length,'Finish serving visitors first')
  s.reports=['Day '+s.day+' · '+s.sales+' sales · net '+(s.gold-s.opening)+'g']
  s.day++;s.opening=s.gold;s.sales=0
  for(const k of keys(items)){
   if(s.orders[k])s.reports.push('Delivered '+s.orders[k]+' × '+items[k].name)
   s.stock[k]+=s.orders[k];s.orders[k]=0
  }
  for(const h of s.heroes){
   if(h.rest){h.rest=false;h.worn=false}
   if(h.trip)resolve(s,h)
  }
  if(s.gold<15){s.gold+=15;s.reports.push('Guild relief +15g')}
  const request=['blade','tonic','pick','blade','ward','cloak','silver'][market(s)]
  s.queue=[(s.day-1)%3,request,s.day%3,'tonic',(s.day+1)%3].filter(x=>typeof x==='string'||!s.heroes[x].rest)
  return s.reports.join(' • ')
 }
 function act(state,cmd){
  const [rev,type,k,value]=cmd
  requireRule(rev===state.history.length,'Stale action')
  requireRule(typeof k==='string' && (typeof value==='boolean'||Number.isInteger(value)))
  const s=JSON.parse(JSON.stringify(state))
  const who=s.queue[0],h=s.heroes[who],i=items[k]
  const next=()=>{s.queue.shift();s.sold=false}
  let msg=''
  if(['price','order','return','display','sell'].includes(type))requireRule(keys(items).includes(k))
  switch(type){
   case 'price':
    requireRule(Number.isInteger(value)&&value>=1&&value<=99,'Price must be 1–99g')
    s.prices[k]=value;msg=i.name+' priced at '+value+'g';break
   case 'order':
    requireRule(i.vendor&&used(s)<capacity&&s.gold>=cost(s,k),'Check funds and space')
    s.gold-=cost(s,k);s.orders[k]++;msg=i.name+' ordered for tomorrow · −'+cost(s,k)+'g';break
   case 'return':
    requireRule(s.stock[k]>0)
    s.stock[k]--;s.gold+=Math.floor(i.cost/2);msg='Traded in '+i.name;break
   case 'display':
    if(s.display.includes(k))s.display=s.display.filter(x=>x!==k)
    else {requireRule(s.display.length<3,'Remove a display item first');s.display.push(k)}
    msg='Window updated';break
   case 'forge':
    requireRule(s.stock.ore&&s.gold>=8,'Requires ore and 8g')
    s.stock.ore--;s.stock.silver++;s.gold-=8;msg='Forged a silver saber · −8g';break
   case 'claim':
    requireRule(s.crate.length&&used(s)<capacity)
    s.stock[s.crate.shift()]++;msg='Collected parcel';break
   case 'sell':{
    requireRule(who!==undefined&&!s.sold&&s.stock[k]>0,'No stock or order closed')
    requireRule(s.prices[k]<=budget(s),'Over budget')
    if(h){
     requireRule(i.slot!=='Material'&&h.gear[i.slot]!==k,'Choose different gear')
     h.gear[i.slot]=k;h.trust++;s.sold=true
    }else{requireRule(k===who&&s.display.includes(k),'Display the requested item first');next()}
    s.stock[k]--;s.gold+=s.prices[k];s.sales++;s.rep++
    msg='Sold '+i.name+' · +'+s.prices[k]+'g';break
   }
   case 'repair':
    requireRule(h&&h.worn&&s.gold>=3)
    h.worn=false;s.gold-=3;msg='Gear repaired · −3g';break
   case 'send':{
    requireRule(h&&keys(routes).includes(k)&&typeof value==='boolean')
    const accepted=k===h.goal||h.trust>=(h.trait==='Ambitious'?2:1)||value
    const id=accepted?k:h.goal
    if(value){requireRule(s.gold>=fee);s.gold-=fee}
    h.trip={id,paid:value}
    msg=h.name+(accepted?' set out for ':' declined and chose ')+routes[id].name+(value?' · −'+fee+'g':'')
    next();break
   }
   case 'pass':requireRule(who!==undefined&&!h);next();msg='Shopper moved on';break
   case 'end':msg=advance(s);break
   default:throw Error('Unknown action')
  }
  s.history.push(cmd);s.log.unshift(msg);s.log.length=Math.min(60,s.log.length)
  return s
 }
 const save=s=>JSON.stringify({version:data.version,seed:s.seed,history:s.history,rng:s.rng})
 function load(raw){
  const x=JSON.parse(raw)
  requireRule(x.version===data.version&&Array.isArray(x.history)&&Number.isInteger(x.seed),'Unsupported save')
  const s=x.history.reduce(act,start(x.seed))
  requireRule(s.rng===x.rng,'Invalid random state')
  return s
 }
 return {start,act,save,load,used,cost,budget,readiness,market}
}
if(typeof module!=='undefined')module.exports=engine
