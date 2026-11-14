import * as E from './engine.js';
import {MAPS,REGION_COLORS} from './maps.js';
import {boardHtml} from './board.js';
import {RESOURCE_LABEL as LABEL,RESOURCE_COLOR as COLOR,emptyFuel} from './data.js';
import {startTable,esc,SEAT} from '../shared/kit.js';
import {RULES} from './rules.js';
const U={plant:null,city:null,run:null,hybridCoal:undefined,scrap:null,keep:null,zoom:1,lastKey:null,inspect:null};
const btn=(text,action,attrs='',disabled=false,cls='')=>`<button class="btn ${cls}" data-act="${action}" ${attrs} ${disabled?'disabled':''}>${text}</button>`;
const fuelText=f=>E.RESOURCES.filter(r=>f[r]).map(r=>`${f[r]} ${LABEL[r].toLowerCase()}`).join(' + ')||'no fuel';
const tower=`<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6 22 94M50 6 78 94M35 48h30M28 70h44M22 94h56M35 48l37 22M65 48 28 70M28 70l50 24M72 70 22 94M39 35h22M31 23h38M31 23l8 12M69 23l-8 12" fill="none" stroke="currentColor" stroke-width="3"/></svg>`;
function plantCard(id,{action='',selected=false,future=false}={}){
 if(id===99)return '<div class="plant stepcard"><b>STEP 3</b><span>Next phase</span></div>';
 const c=E.PLANTS[id];return `<button class="plant ${future?'future':''} ${selected?'selected':''}" style="--fuel:${COLOR[c.type]}" ${action?`data-act="${action}" data-id="${id}"`:''} aria-label="Plant ${id}, ${c.fuel?`${c.fuel} ${LABEL[c.type]}`:'no fuel'}, powers ${c.power} cities${future?', future market':''}" ${selected?'aria-pressed="true"':''}><span class="plant-head"><b>${String(id).padStart(2,'0')}</b><span>${c.type==='green'?'RENEWABLE':c.type.toUpperCase()}</span></span><span class="plant-art art-${c.type}">${tower}</span><span class="plant-bottom"><span>${c.fuel?`${c.fuel} × ${LABEL[c.type]}`:'No fuel'}</span><strong>⚡ ${c.power}</strong></span></button>`;
}
function lobby(L,host,ctx){
 const map=L.settings.map||'usa',n=Math.max(2,L.players.length),regions=L.settings.regions?String(L.settings.regions).split(',').map(Number).filter(Number.isInteger):E.defaultRegions(map,n),valid=E.validRegions(map,regions,n);
 return `<div class="row between"><b>Choose your board</b>${ctx.seg('map',[['usa','USA'],['germany','Germany'],['india','India']],map,host)}</div><p class="muted">Classic base game · ${E.CONFIG[n].limit} plants per company · finish at ${E.CONFIG[n].end} cities.</p><div class="region-picks">${MAPS[map].regions.map((name,i)=>`<button style="--region:${REGION_COLORS[i]}" data-act="region" data-id="${i}" aria-pressed="${regions.includes(i)}" ${host?'':'disabled'}>${name}</button>`).join('')}</div><p class="${valid?'muted':'error'}">Select ${E.CONFIG[n].regions} connected regions. ${regions.length} selected.${valid?'':' Adjust before starting.'}</p>${host?btn('Use suggested regions','regions-auto','',false,'ghost small'):''}`;
}
function game(ctx){
 const v=ctx.V(),p=v.players[v.me],m=MAPS[v.map],mine=ctx.myTurn();
 const phase=v.discard?'Replace a plant':{auction:'Power plant auction',resources:'Buy resources',building:'Build your network',bureaucracy:'Power your cities',gameOver:'Final results'}[v.phase];
 return `<div id="table" class="pg-table ph-${v.discard?'discard':v.phase} ${mine?'my-turn':''}">${ctx.topBar(`<a class="wordmark" href="../">TABLE NIGHT <span>/</span> POWER GRID</a><span class="room-tag">${esc(ctx.S.code||'')}</span>`)}
 <div class="pg-status"><div><span class="eyebrow">${m.name} / Round ${v.round} / Step ${v.step}</span><h1>${phase}</h1></div><div class="phase-steps">${['auction','resources','building','bureaucracy'].map((s,i)=>`<span class="${s===v.phase?'active':''}"><b>${i+2}</b>${['Auction','Resources','Build','Power'][i]}</span>`).join('')}</div></div>
 <div class="player-strip">${v.order.map((id,i)=>{const x=v.players.find(p=>p.id===id),seat=v.players.indexOf(x);const au=v.auction,tag=au?(au.leader===id?`<em class="bidtag">${au.bid} E</em>`:au.active.includes(id)?'':`<em class="bidtag out">out</em>`):'';return `<button class="company ${v.waiting.includes(id)?'turn':''} ${id===p.id?'you':''}" style="--seat:${SEAT[seat]}" data-act="inspect" data-pid="${id}"><span class="seat" aria-hidden="true"><i>${i+1}</i></span><span class="co-txt"><b>${esc(x.name)}${id===p.id?' <span class="you-tag">you</span>':''}</b><small><span class="hs">⌂ ${x.cities.length}</span> <span class="cap">⚡ ${x.plants.reduce((s,c)=>s+E.PLANTS[c].power,0)}</span></small></span>${tag}<span class="tmr" data-tmr="${id}"></span></button>`;}).join('')}</div>
 <div class="workspace"><main class="board-area"><div class="board-head"><div><span class="eyebrow">TRANSMISSION NETWORK</span><h2>${{USA:'United States',Germany:'Deutschland',India:'India'}[m.name]||m.name}</h2></div><div class="map-tools">${btn('−','zoom-out','aria-label="Zoom out"')}${btn('Fit','zoom-fit')}${btn('+','zoom-in','aria-label="Zoom in"')}</div></div><div class="map-viewport"><div class="map-size" style="--z:${U.zoom}">${board(v,p)}</div></div><div class="map-key">${v.regions.map(i=>`<span><i style="background:${REGION_COLORS[i]}"></i>${m.regions[i]}</span>`).join('')}<span>House slots: ${[10,15,20].slice(0,v.step).join(' / ')} E</span></div><div class="market-section"><div class="section-label"><h2>Power plant market</h2><span>${v.step===3?'All plants available':'First four available · rest future'} · ${v.deckCount} in deck</span></div><div class="plant-market">${v.market.map((id,i)=>(v.step<3&&i===4?'<span class="future-label">Future market</span>':'')+plantCard(id,{action:'select-plant',selected:U.plant===id||v.auction?.plant===id,future:v.step<3&&i>=4})).join('')}</div></div></main>
 <aside class="control-rail scroll"><div class="your-company"><span class="eyebrow">YOUR COMPANY</span><div class="balance"><strong>${p.money}<small> ELEKTRO</small></strong><span>${p.cities.length}<small> / ${E.CONFIG[v.players.length].end} cities</small></span></div></div><section class="action-panel ${mine?'is-turn':''}" aria-live="polite"><div class="turn-label">${mine?'YOUR TURN':v.phase==='gameOver'?'GAME COMPLETE':`WAITING FOR ${esc(ctx.plainName(v.turn)).toUpperCase()}`}</div>${actions(v,p,ctx)}</section>${v.phase==='resources'?`<section class="owned-section"><div class="section-label"><h2>Your power plants</h2><span>${p.plants.length}/${E.CONFIG[v.players.length].limit}</span></div><div class="owned">${p.plants.map(id=>plantCard(id,{action:v.discard?'scrap-select':v.phase==='bureaucracy'?'run-select':'inspect-plant',selected:U.scrap===id||U.run?.includes(id)})).join('')||'<p class="muted">Win an auction to buy your first plant.</p>'}</div><div class="fuel-inventory">${E.RESOURCES.map(r=>`<span style="--fuel:${COLOR[r]}"><i></i>${p.fuel[r]} ${LABEL[r]}</span>`).join('')}</div><small class="muted">Storage is pooled automatically across compatible plants.</small></section>`:`<section class="owned-section"><div class="section-label"><h2>Your power plants</h2><span>${p.plants.length}/${E.CONFIG[v.players.length].limit}</span></div><div class="owned">${p.plants.map(id=>plantCard(id,{action:v.discard?'scrap-select':v.phase==='bureaucracy'?'run-select':'inspect-plant',selected:U.scrap===id||U.run?.includes(id)})).join('')||'<p class="muted">Win an auction to buy your first plant.</p>'}</div><div class="fuel-inventory">${E.RESOURCES.map(r=>`<span style="--fuel:${COLOR[r]}"><i></i>${p.fuel[r]} ${LABEL[r]}</span>`).join('')}</div><small class="muted">Storage is pooled automatically across compatible plants.</small></section><section class="resource-market"><h2>Resource market</h2>${E.RESOURCES.map(r=>resourceRow(v,p,r,mine)).join('')}<p class="muted tiny">Next refill: ${E.RESOURCES.map((r,i)=>`${E.REFILL[v.players.length][v.step-1][i]} ${r}`).join(' · ')}</p></section>`}<details class="ledger"><summary>Table log <span>Round ${v.round}</span></summary><ol>${v.log.slice().reverse().map(x=>`<li><small>R${x.round}</small>${esc(x.text)}</li>`).join('')}</ol></details></aside></div><div class="pg-footer"><span>CLASSIC EDITION · 2–6 PLAYERS</span><span>${esc(v.last?.text||'')}</span></div></div>`;
}
const citiesForBounds=(m,active)=>m.cities.filter(c=>active.has(c.id));
function board(v,p){
 const m=MAPS[v.map],active=new Set(E.activeCities(v).map(c=>c.id)),q=U.city?v.quotes[U.city]:null;
 return boardHtml({map:v.map,cities:m.cities,edges:m.edges,active,regions:v.regions,colors:REGION_COLORS,seat:SEAT,players:v.players,me:v.players[v.me]?.id,selected:U.city,path:q?.path||[],quotes:v.quotes,onReady:()=>T.render()});
}
function actions(v,p,ctx){
 const mine=ctx.myTurn(),a=v.auction;
 if(v.phase==='gameOver')return `<h2>${v.winners.map(id=>esc(ctx.plainName(id))).join(' & ')} ${v.winners.length>1?'win':'wins'}</h2><p>Most cities powered: ${Math.max(...v.players.map(p=>p.powered))}.</p>${btn('View results','over','',false,'big')}`;
 if(v.discard){
  if(!mine)return `<h2>${esc(ctx.plainName(v.turn))} is replacing a plant</h2><p>Fuel can be transferred to compatible remaining plants.</p>`;
  const keep=U.keep||p.fuel,plants=p.plants.filter(x=>x!==U.scrap),ok=U.scrap&&U.scrap!==v.discard.newPlant&&E.storage(plants,keep);
  return `<h2>Choose an older plant to scrap</h2><p>You may keep ${E.CONFIG[v.players.length].limit} plants. Select one below, then keep the fuel that fits.</p>${U.scrap?`<strong>Scrapping plant ${U.scrap}</strong><div class="keep-fuel">${E.RESOURCES.map(r=>`<label>${LABEL[r]}<input type="number" min="0" max="${p.fuel[r]}" value="${keep[r]}" data-keep="${r}" aria-label="Keep ${r}"></label>`).join('')}</div>${btn('Keep maximum fuel','keep-max','',false,'ghost')}${btn('Confirm replacement','scrap-confirm','',!ok,'big')}`:''}`;
 }
 if(v.phase==='auction'){
  if(a)return `<h2>Plant ${a.plant} · ${a.bid} E</h2><div class="block">${plantCard(a.plant,{selected:true})}<div class="gavel"><small>HIGH BID</small><strong>${a.bid}<span> E</span></strong><span class="lead" style="--seat:${SEAT[v.players.findIndex(x=>x.id===a.leader)]}">${esc(ctx.plainName(a.leader))}</span><small>${a.active.length} still bidding</small></div></div>${mine?`<div class="bidrow"><label class="input-label">Your bid<input id="bid" type="number" min="${a.bid+1}" max="${p.money}" value="${a.bid+1}"></label>${btn('Raise bid','bid','',p.money<=a.bid,'big')}</div><div class="action-row">${btn('Pass this auction','pass','',false,'ghost')}</div>`:''}`;
  const c=v.market.includes(U.plant)?E.PLANTS[U.plant]:null,valid=E.currentMarket(v).includes(U.plant);
  return `<h2>${mine?'Select a power plant':'Auction in progress'}</h2><p>${mine?'Choose from the current market to open bidding.':'Each company can buy one plant per round.'}</p>${mine&&c?`<p><b>Plant ${c.id}</b> · ${c.power} cities · ${c.fuel?`${c.fuel} ${LABEL[c.type]}`:'no fuel needed'}</p>${valid?`<div class="bidrow"><label class="input-label">Opening bid<input id="bid" type="number" min="${c.id}" max="${p.money}" value="${c.id}"></label>${btn('Start auction','auction','',c.id>p.money,'big')}</div>`:'<p class="muted">Future plant — not yet available.</p>'}`:''}${mine&&v.round>1?btn('Skip buying this round','pass','',false,'ghost'):mine?'<p class="muted">Round 1: every company must buy a plant.</p>':''}`;
 }
 if(v.phase==='resources')return `<h2>${mine?'Stock your plants':'Resource purchasing'}</h2><p>Prices rise as the market empties. Each plant stores two runs of fuel.</p><div class="resource-market">${E.RESOURCES.map(r=>resourceRow(v,p,r,mine)).join('')}<p class="muted tiny">You hold ${fuelText(p.fuel)} · ${p.money} E. Next refill: ${E.RESOURCES.map((r,i)=>`${E.REFILL[v.players.length][v.step-1][i]} ${r}`).join(' · ')}</p></div>${mine?btn('Finish buying resources','done','',false,'big'):''}`;
 if(v.phase==='building'){
  const c=MAPS[v.map].cities.find(x=>x.id===U.city),q=c&&v.quotes[c.id];
  return `<h2>${mine?'Connect a city':'Network building'}</h2><p>${p.cities.length?'Select a city to preview your cheapest connection.':'Your first house can go in any available city in the playing area.'}</p>${c?`<div class="quote"><strong>${esc(c.name)}</strong>${q?.error?`<p>${q.error}</p>`:`<dl><dt>House</dt><dd>${q.house} E</dd><dt>Connection</dt><dd>${q.connection} E</dd><dt>Total</dt><dd><b>${q.cost} E</b></dd></dl>${mine?btn(`Build here · ${q.cost} E`,'build','',q.cost>p.money,'big'):''}`}</div>`:''}${mine?btn('Finish building','done','',false,c?'ghost':'big'):''}<small class="muted">Step 2 at ${E.CONFIG[v.players.length].step2} cities. Final round at ${E.CONFIG[v.players.length].end}.</small>`;
 }
 const ids=U.run??E.bestProduction(p).ids;let run,error;try{run=E.production(p,ids,U.hybridCoal);}catch(e){error=e.message;}
 const hybrid=ids.reduce((s,id)=>s+(E.PLANTS[id].type==='hybrid'?E.PLANTS[id].fuel:0),0);
 return `<h2>${mine?'Dispatch your plants':'Cities are powering up'}</h2><p>Select which of your plants to run. Fuel is spent once per plant; excess power is wasted.</p>${mine?`${btn('Select efficient plants','run-best','',false,'ghost')}${hybrid?`<label class="input-label">Coal for hybrid plants (rest uses oil)<input id="hybrid" type="number" min="0" max="${hybrid}" value="${U.hybridCoal??run?.hybridCoal??0}"></label>`:''}${error?`<p class="error">${error}</p>`:`<div class="dispatch-total"><b>${run.powered}</b><span>cities powered<br><strong>+${run.income} Elektro</strong></span></div><p class="muted">Consumes ${fuelText(run.use)}.</p>`}${btn('Generate power & collect','power','',!!error,'big')}`:''}`;
}
function resourceRow(v,p,r,mine){
 const cost=E.price(r,v.stock[r]),can=mine&&v.phase==='resources'&&cost!==null&&cost<=p.money&&E.storage(p.plants,{...p.fuel,[r]:p.fuel[r]+1});
 return `<div class="resource-row" style="--fuel:${COLOR[r]}"><i></i><span><b>${LABEL[r]}</b><small>${v.stock[r]} left</small></span><strong>${cost===null?'Sold out':cost+' E'}</strong>${btn('+1','buy',`data-r="${r}" aria-label="Buy one ${r}"`,!can)}</div>`;
}
function scores(ctx){const v=ctx.V();return `<table><thead><tr><th>Company</th><th>Cities</th><th>Powered</th><th>Cash</th></tr></thead><tbody>${v.players.slice().sort((a,b)=>b.powered-a.powered||b.cities.length-a.cities.length).map(p=>`<tr><td>${esc(p.name)}</td><td>${p.cities.length}</td><td>${p.powered}</td><td>${p.money??'Hidden'}</td></tr>`).join('')}</tbody></table>`;}
function overlay(ctx){
 const v=ctx.V();if(!v||!U.inspect)return '';
 const p=v.players.find(p=>p.id===U.inspect);if(!p)return '';
 return `<div class="overlay"><div class="sheet" role="dialog" aria-modal="true" aria-label="Company details"><div class="sheethead"><h2>${esc(p.name)}</h2>${btn('Close','inspect-close')}</div><div class="sheetbody"><p>${p.cities.length} cities · ${p.money===null?'Cash hidden':`${p.money} Elektro`}</p><div class="owned">${p.plants.map(id=>plantCard(id)).join('')}</div><p>Fuel: ${fuelText(p.fuel)}</p><p>${p.cities.map(id=>esc(MAPS[v.map].cities[+id].name)).join(' · ')||'No cities yet'}</p></div></div></div>`;
}
function onAct(a,el,ctx){
 const v=ctx.V(),p=v?.players[v.me],send=a=>ctx.room.act(a);
 if(a==='set'&&el.dataset.k==='map'){ctx.room.settings({map:el.dataset.v,regions:''});return true;}
 if(a==='region'||a==='regions-auto'){
  const L=ctx.S.lobby,map=L.settings.map||'usa',n=Math.max(2,L.players.length);if(!ctx.room.isHost)return true;
  let r=L.settings.regions?String(L.settings.regions).split(',').map(Number).filter(Number.isInteger):E.defaultRegions(map,n);
  if(a==='regions-auto')r=E.defaultRegions(map,n);else {const i=+el.dataset.id;r=r.includes(i)?r.filter(x=>x!==i):[...r,i];}
  ctx.room.settings({regions:r.length?r.join(','):'none'});return true;
 }
 if(a==='city')U.city=el.dataset.id;
 else if(a==='select-plant'||a==='inspect-plant')U.plant=+el.dataset.id;
 else if(a==='zoom-in')U.zoom=Math.min(2.5,U.zoom+.25);
 else if(a==='zoom-out')U.zoom=Math.max(1,U.zoom-.25);
 else if(a==='zoom-fit')U.zoom=1;
 else if(a==='auction')send({type:'auction',plant:U.plant,amount:+document.querySelector('#bid').value});
 else if(a==='bid')send({type:'bid',amount:+document.querySelector('#bid').value});
 else if(a==='pass')send({type:'pass'});
 else if(a==='done')send({type:'done'});
 else if(a==='build')send({type:'build',city:U.city});
 else if(a==='buy')send({type:'buy',resource:el.dataset.r,count:1});
 else if(a==='run-select'){if(!ctx.myTurn())return true;U.run??=E.bestProduction(p).ids;const id=+el.dataset.id;U.run=U.run.includes(id)?U.run.filter(x=>x!==id):[...U.run,id];U.hybridCoal=undefined;}
 else if(a==='run-best'){const b=E.bestProduction(p);U.run=b.ids;U.hybridCoal=b.hybridCoal;}
 else if(a==='power')send({type:'power',plants:U.run??E.bestProduction(p).ids,hybridCoal:U.hybridCoal});
 else if(a==='scrap-select'){if(!ctx.myTurn()||+el.dataset.id===v.discard.newPlant)return true;U.scrap=+el.dataset.id;U.keep={...p.fuel};}
 else if(a==='keep-max'){
  U.keep=emptyFuel();for(const r of ['uranium','garbage','coal','oil'])for(let i=0;i<p.fuel[r];i++){U.keep[r]++;if(!E.storage(p.plants.filter(id=>id!==U.scrap),U.keep)){U.keep[r]--;break;}}
 }else if(a==='scrap-confirm')send({type:'discard',plant:U.scrap,keep:U.keep});
 else if(a==='inspect')U.inspect=el.dataset.pid;
 else if(a==='inspect-close')U.inspect=null;
 else return;
 ctx.render();return true;
}
const T=startTable({path:'powergrid',letter:'P',engine:E,hook:'__powergrid',title:'Power Grid',prefix:'powergrid-',min:2,max:6,rules:RULES,
 defaults:{timer:180,map:'usa',regions:''},timers:[[120,'2 min'],[180,'3 min'],[300,'5 min']],eyebrow:'Table Night · Strategy · USA / Germany',
 blurb:'Bid for power plants. Secure your fuel. Connect the country. Build an energy empire with <b>2–6 friends</b> in an online room. Designed for laptop and desktop.',
 hero:()=>`<div class="cover"><img src="art/cover.webp" alt="An illuminated industrial city and electrical network"><span>${tower}</span></div>`,lobby,game,scores,podium:ctx=>`<h2>${ctx.V().winners.map(id=>esc(ctx.plainName(id))).join(' & ')} ${ctx.V().winners.length>1?'win':'wins'}</h2><p>Ranked by cities powered, then cash, then connected cities.</p>${scores(ctx)}`,overlay,onAct,
 onView:(v,prev)=>{const key=`${v.gameId}:${v.round}:${v.phase}:${v.turn}:${v.discard?.newPlant||''}`;if(U.lastKey!==key){U.lastKey=key;U.resetScroll=true;U.run=null;U.hybridCoal=undefined;U.scrap=null;U.keep=null;}if(prev?.round!==v.round)U.city=null;},
 afterRender:()=>{const vp=document.querySelector('.map-viewport'),pm=vp?.querySelector('.pgmap');if(pm){vp.style.setProperty('--mar',pm.style.getPropertyValue('--ar'));if(U.mapScroll){vp.scrollLeft=U.mapScroll[0];vp.scrollTop=U.mapScroll[1];}}const ap=document.querySelector('.action-panel'),tb=document.querySelector('#table');if(ap&&tb)tb.style.setProperty('--dockh',ap.offsetHeight+'px');if(U.resetScroll){const rail=document.querySelector('.control-rail');if(rail)rail.scrollTop=0;U.resetScroll=false;}document.querySelector('#hybrid')?.addEventListener('change',e=>{U.hybridCoal=+e.target.value;T.render();});document.querySelectorAll('[data-keep]').forEach(el=>el.addEventListener('change',e=>{U.keep[el.dataset.keep]=+e.target.value;T.render();}));}
});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.city')){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}if(e.key==='Escape'&&U.inspect){U.inspect=null;T.render();}});

document.addEventListener('scroll',e=>{if(e.target.classList?.contains('map-viewport'))U.mapScroll=[e.target.scrollLeft,e.target.scrollTop];},true);
