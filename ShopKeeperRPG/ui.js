const game=engine(data), {items,routes,fee,capacity}=data
const $=id=>document.getElementById(id)
let s=game.start(),tab='Counter',route='',message=''
const auto='hart1',manual='hartManual1'
try{if(localStorage[auto])s=game.load(localStorage[auto])}catch{message='Autosave unavailable. Use export to keep your progress.'}
const button=(label,a,k='',v=false,primary=false,disabled=false)=>
 '<button data-action="'+a+'" data-key="'+k+'" data-value="'+v+'" class="'+(primary?'primary':'')+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
const row=(title,sub,buttons='')=>'<div class="line row"><div class="grow"><b>'+title+'</b><br><small>'+sub+'</small></div>'+buttons+'</div>'
function stock(){
 return '<section class="pad"><h2>Stockroom · '+game.used(s)+' / '+capacity+'</h2><p>Orders reserve space and arrive tomorrow. Window slots '+s.display.length+'/3. Trade-ins pay half base cost.</p>'+
 button('Forge saber · 1 ore + 8g','forge','',false,true,!s.stock.ore||s.gold<8)+(s.crate.length?button('Claim parcel ×'+s.crate.length,'claim'):'')+
 Object.keys(items).map(k=>{
 const i=items[k],shown=s.display.includes(k)
 return row(icon(k)+i.name+' ×'+s.stock[k]+(s.orders[k]?' (+'+s.orders[k]+' due)':''),(i.vendor||'Special goods')+' · '+i.tag,
 '<label>Price <input type="number" min="1" max="99" data-price="'+k+'" value="'+s.prices[k]+'"></label>'+button(shown?'Remove':'Display','display',k,false,shown)+
 (i.vendor?button('Order · '+game.cost(s,k)+'g','order',k,false,false,s.gold<game.cost(s,k)||game.used(s)>=capacity):'')+button('Trade in','return',k,false,false,!s.stock[k]))
 }).join('')+'</section>'
}
function ledger(){
 return '<section class="pad"><h2>Guild ledger</h2>'+s.heroes.map(h=>row(h.name+' · '+h.xp+' XP',h.rest?'Resting':h.trip?'Away at '+routes[h.trip.id].name:'Goal · '+routes[h.goal].name)).join('')+'<h3>Field notes</h3>'+Object.keys(routes).map(k=>row(routes[k].name,routes[k].threat+' · '+(s.known.includes(k)?routes[k].tip:'Unexplored'))).join('')+'<h3>Recent activity</h3>'+s.log.map(l=>'<div class="line">'+l+'</div>').join('')+'</section>'
}
function settings(){
 return '<section class="pad"><h2>Save book</h2><p>Automatic progress and one manual slot in this browser. Export a file for a portable copy.</p><div class="row">'+button('Save','save')+button('Load','load')+button('Export JSON','export')+'<label>Import <input type="file" id="file" accept=".json"></label></div><p></p><label>Seed <input type="number" id="seed" value="'+s.seed+'"></label> '+button('New game','reset')+'<details><summary>Inspect state & content</summary><pre id="inspect"></pre></details></section>'
}
function render(){
 $('stats').textContent='Day '+s.day+'   ·   '+s.gold+' gold   ·   '+s.rep+' renown   ·   '+s.queue.length+' waiting'
 $('tabs').innerHTML=['Counter','Stock','Ledger','Save'].map((t,i)=>button(['Shop','Inventory','Guild ledger','Save'][i],'tab',t,false,t===tab)).join('')
 $('notice').textContent=message||data.news[game.market(s)]
 $('journal').innerHTML='<details><summary>'+(s.reports.length?'Guild report':'Guild goal')+'</summary><aside><h3>'+(s.won?'Drake scale secured!':'Bring home a drake scale')+'</h3><p>Commission Moonfall Mine for silver ore. Forge a saber in Inventory, clear the crypt and prepare for Drake Peak.</p><p>'+data.news[game.market(s)]+'</p>'+s.reports.map(x=>'<p class="line">'+x+'</p>').join('')+'</aside></details>'
 $('view').innerHTML=({Counter:counter,Stock:stock,Ledger:ledger,Save:settings}[tab])()
 if($('inspect'))$('inspect').textContent=JSON.stringify({s,data},null,2)
}
function commit(next,msg){
 s=next;message=msg||s.log[0]
 try{localStorage[auto]=game.save(s)}catch{message+=' · Autosave unavailable. Export a copy.'}
 render()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b||!b.isConnected)return
 const {action:a,key:k,value:v}=b.dataset
 try{
 if(a==='tab'){tab=k;message='';render();window.scrollTo(0,0);return}
 if(a==='save'){localStorage[manual]=game.save(s);message='Saved day '+s.day;render();return}
 if(a==='export'){
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([game.save(s)],{type:'application/json'}))
 link.download='Hart-day-'+s.day+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);return
 }
 if(a==='load'||a==='reset'){
 const next=a==='load'?game.load(localStorage[manual]||'{}'):game.start(Number($('seed').value))
 if(confirm('Replace current progress?')){route='';tab='Counter';commit(next,'Book opened.')}return
 }
 const next=game.act(s,[s.history.length,a,k,v==='true'])
 if(['send','pass','end'].includes(a)||next.queue.length!==s.queue.length){route='';window.scrollTo(0,0)}
 commit(next,a==='end'?'Day '+next.day+' · Guild report ready.':'')
 }catch(err){message=err.message;render()}
})
document.addEventListener('change',async e=>{
 const el=e.target
 try{
 if(el.id==='route'){route=el.value;render()}
 if(el.dataset.price)commit(game.act(s,[s.history.length,'price',el.dataset.price,Number(el.value)]))
 if(el.id==='file'&&el.files.length){
 const next=game.load(await el.files[0].text())
 if(confirm('Import day '+next.day+' and replace progress?')){route='';tab='Counter';commit(next,'Imported.')}
 }
 }catch(err){message=err.message;render()}
})
render()
