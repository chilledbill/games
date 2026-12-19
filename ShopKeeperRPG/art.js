function icon(k){
 const shapes={
 blade:'<path fill="#b6cde0" d="M14 30L33 7l10-3-3 10-22 20z"/><path fill="#fff" d="M15 30L42 5 22 30z"/><path fill="#965232" d="M4 40l10-11 5 5L8 45z"/><path d="M7 22l18 18-5 1L6 27z"/><circle cx="6" cy="42" r="4"/>',
 pick:'<path fill="#ab6138" d="M4 40L33 6l5 5L9 45z"/><path fill="#bacbd3" d="M7 5Q41 1 44 40L33 22 24 23 25 14z"/><path d="M24 10l11 9-5 6-11-9z"/>',
 cloak:'<path fill="#b54022" d="M3 40L13 15Q23-8 35 14l10 26-18-4-13 8z"/><path fill="#552024" d="M15 17Q22 0 33 16l-10 6z"/><path fill="#ff9938" d="M22 22L9 39l7-19 18-3 7 19-12-13z"/><circle cx="24" cy="21" r="4"/>',
 tonic:'<path fill="#e5eced" d="M18 8h12v11a14 14 0 1 1-12 0z"/><circle fill="#dc244c" cx="24" cy="31" r="12"/><path d="M16 3h16v7H16zM14 12h20v4H14z"/><ellipse fill="white" cx="19" cy="27" rx="3" ry="5"/>',
 ward:'<path d="M24 1l5 13 11-6-5 12 12 5-13 4 6 12-12-6-4 12-5-13-12 6 6-12-12-4 13-5L8 7l12 7z"/><circle fill="#ff9023" cx="24" cy="24" r="9"/><circle fill="#fff4aa" cx="22" cy="21" r="4"/>',
 ore:'<path fill="#a6bccc" d="M3 30l9-17 15-8 16 11 2 16-18 10-19-3z"/><path fill="#fff" d="M3 30l24-25-1 19 17-8-16 26-1-18z"/>',
 scale:'<path fill="#b13e24" d="M24 45Q3 29 5 10L24 2l19 8q1 18-19 35Z"/><path fill="#ff9e3d" d="M24 42L11 14l13 6 13-6z"/>'
 }
 return '<svg class="icon" aria-hidden="true" viewBox="0 0 48 48" fill="#efbf5c" stroke="#432915" stroke-width="1.3" stroke-linejoin="round">'+(k==='silver'?shapes.blade.replace('#b6cde0','#74fafa').replace('#965232','#365a95'):shapes[k])+'</svg>'
}
function portrait(n,h){
 return `<div class="portrait"><div class="sprite" style="background-position:${n*100/3}% center"></div><div class="name">${h?h.name:'Market shopper'}<small>${h?h.trait+'  ·  Lv. '+(1+Math.floor(h.xp/2))+'  ·  Trust '+h.trust:'Walk-in customer'}</small></div></div>`
}
function counter(){
 if(!s.queue.length)return '<section class="pad"><h2>Closing time</h2><p>'+s.sales+' sales · '+(s.gold-s.opening)+'g net today. Order supplies before turning in.</p>'+button('Restock','tab','Stock')+' '+button('Start day '+(s.day+1),'end','',false,true)+'</section>'
 const who=s.queue[0],h=s.heroes[who],budget=game.budget(s)
 const panel=(title,body)=>'<section class="panel"><h2>'+title+'</h2>'+body+'</section>'
 const inventory=body=>panel('Shop inventory',body+'<div class="manage">'+button('Manage stock','tab','Stock')+'</div>')
 if(!h){
 const i=items[who],shown=s.display.includes(who)
 return '<div class="stage">'+portrait(3)+panel('Customer request','<blockquote>“I’m looking for a '+i.name.toLowerCase()+'. I have '+budget+'g to spend.”</blockquote><p>Walk-ins buy from your three window slots.</p>'+button('Let them go','pass'))+inventory(row(icon(who)+i.name,s.stock[who]+' in stock · '+(shown?'Displayed':'In storage'),button('Sell · '+s.prices[who]+'g','sell',who,false,true,!shown||!s.stock[who]||budget<s.prices[who]))+'<p>Swap display items or adjust prices in Stock.</p>')+'</div>'
 }
 const id=route||h.goal,r=routes[id],ready=game.readiness(s,h,id)
 const gear=Object.values(h.gear).map(k=>items[k].name).join(', ')||'No equipment'
 const request=`<blockquote>“${h.xp?'I’m bound for '+routes[h.goal].name+'. What’s your advice?':h.line}”</blockquote>
 <div class="fact"><span>Budget</span><b>${budget} G</b></div>
 <label class="fact">Destination<select id="route">${Object.keys(routes).map(k=>'<option value="'+k+'" '+(id===k?'selected':'')+'>'+routes[k].name+'</option>').join('')}</select></label>
 <div class="fact">Readiness <b class="${ready.score>=r.difficulty?'good':'bad'}">${ready.score>=r.difficulty?'Prepared':'Underprepared'} · ${ready.score}/${r.difficulty}</b></div>
 <small>${ready.reason} · luck ±1</small>
 <p class="discovery">✧ &nbsp; ${s.known.includes(id)?'Shared tip · '+r.tip:'Threat · '+r.threat+' — visit to discover a tip.'}</p>
 <div class="actions">${button('Advise & send','send',id)}${button('Commission · '+fee+'g','send',id,true,true,s.gold<fee)}</div>
 <small>${id!==h.goal&&h.trust<2?'Low trust. Only a commission will change this plan.':'Returns tomorrow.'} Commission for ${items[r.loot].name.toLowerCase()} on success. Otherwise ${h.name} keeps the loot.</small>`
 const offers=Object.keys(items).filter(k=>s.stock[k]&&items[k].slot!=='Material'&&h.gear[items[k].slot]!==k)
 const goods=s.sold?'<p>Sale complete. Choose a destination for '+h.name+'.</p>':offers.map(k=>{
 const i=items[k],test={...h,gear:{...h.gear,[i.slot]:k}},delta=game.readiness(s,test,id).score-ready.score
 return row(icon(k)+i.name+' ×'+s.stock[k],i.tag+' · '+(delta>=0?'+':'')+delta+' readiness',button('Sell · '+s.prices[k]+'g','sell',k,false,i.tag===r.threat,s.prices[k]>budget))
 }).join('')||'<p>No eligible items in stock.</p>'
 return '<div class="stage">'+portrait(who,h)+panel('Customer request',request)+inventory(goods+'<div class="gear"><small>Equipped · '+gear+'</small> '+(h.worn?button('Repair · 3g','repair'):'')+'</div>'+(!s.sold?'<small>One sale per visit. Replaces the same slot.</small>':''))+'</div>'
}
