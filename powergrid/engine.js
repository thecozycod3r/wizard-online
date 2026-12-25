// Classic Power Grid (2004 / August 2009 rules). Pure, serializable game state.
import {MAPS} from './maps.js';
import {PLANTS,RESOURCES,CONFIG,REFILL,TOTAL,emptyFuel,price,income} from './data.js';
export {PLANTS,RESOURCES,CONFIG,REFILL,TOTAL,price,income};
export const MIN_PLAYERS=2, MAX_PLAYERS=6;
const fail = m => { throw new Error(m); };
const shuffle = a => {for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const player = (G,id) => G.players.find(p=>p.id===id);
const maxCities = G => Math.max(...G.players.map(p=>p.cities.length));
const highest = p => Math.max(0,...p.plants);
const sortOrder = G => G.order.sort((a,b)=>player(G,b).cities.length-player(G,a).cities.length || highest(player(G,b))-highest(player(G,a)));
const log = (G,text) => {G.log.push({round:G.round,text}); if(G.log.length>80) G.log.shift(); G.last={n:++G.n,text,kind:'move'};};
export function validRegions(map, regions, n) {
 if(!Array.isArray(regions)||regions.length!==CONFIG[n]?.regions||new Set(regions).size!==regions.length||regions.some(r=>!Number.isInteger(r)||r<0||r>5))return false;
 const seen=new Set([regions[0]]), m=MAPS[map]; if(!m)return false;
 let changed=true;while(changed){changed=false;for(const [a,b] of m.edges){const ra=m.cities[+a].region,rb=m.cities[+b].region;if(regions.includes(ra)&&regions.includes(rb)&&seen.has(ra)!==seen.has(rb)){seen.add(ra);seen.add(rb);changed=true;}}}
 return seen.size===regions.length;
}
export function defaultRegions(map,n) {
 const count=CONFIG[n]?.regions??3;
 for(let mask=1;mask<64;mask++){const r=Array.from({length:6},(_,i)=>i).filter(i=>mask&(1<<i));if(r.length===count&&validRegions(map,r,n))return r;}
}
export function newGame(players,settings={}) {
 const n=players.length;if(!CONFIG[n])fail('Power Grid needs 2–6 players.');
 if(new Set(players.map(p=>p.id)).size!==n)fail('Duplicate players.');
 const map=['germany','india'].includes(settings.map)?settings.map:'usa';
 const regions=settings.regions?String(settings.regions).split(',').map(Number):defaultRegions(map,n);
 if(!validRegions(map,regions,n))fail(`Choose ${CONFIG[n].regions} connected regions.`);
 let deck=shuffle(Object.keys(PLANTS).map(Number).filter(x=>x>10&&x!==13));
 const removed=deck.splice(0,CONFIG[n].remove);deck=[13,...deck,99];
 const G={v:1,game:'powergrid',gameId:Math.random().toString(36).slice(2),seq:0,n:0,settings:{...settings,map},map,regions,round:1,step:1,phase:'auction',
 players:players.map(p=>({id:p.id,name:p.name,money:50,plants:[],fuel:emptyFuel(),cities:[],powered:0,earned:0})),order:shuffle(players.map(p=>p.id)),
 deck,removed,market:[3,4,5,6,7,8,9,10],stock:{coal:24,oil:18,garbage:6,uranium:2},done:[],auction:null,discard:null,sold:0,pending3:false,log:[],last:null,winner:null,winners:[]};
 G.turn=G.order[0];log(G,`${MAPS[map].name} · classic rules · ${n} players. First auctions begin.`);return G;
}
export const waitingOn = G => G.phase==='gameOver'?[]:[G.turn];
export const timerKey = G => `${G.round}:${G.phase}:${G.turn}:${G.auction?.bid??''}:${G.discard?.newPlant??''}`;
export const activeCities = G => MAPS[G.map].cities.filter(c=>G.regions.includes(c.region));
export const currentMarket = G => G.market.filter(x=>x!==99).slice(0,G.step===3?6:4);
export function storage(plants,fuel) {
 const cap=emptyFuel();let hybrid=0;
 for(const id of plants){const c=PLANTS[id];if(c.type==='hybrid')hybrid+=2*c.fuel;else if(c.type!=='green')cap[c.type]+=2*c.fuel;}
 if(RESOURCES.some(r=>!Number.isInteger(fuel[r])||fuel[r]<0))return false;
 return fuel.garbage<=cap.garbage&&fuel.uranium<=cap.uranium&&Math.max(0,fuel.coal-cap.coal)+Math.max(0,fuel.oil-cap.oil)<=hybrid;
}
// Fuel is pooled by company: a feasible assignment is equivalent to free transfers between compatible plants.
export function production(p,ids,hybridCoal) {
 if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.some(id=>!p.plants.includes(id)))fail('Select your own plants once each.');
 const use=emptyFuel();let hybrid=0,power=0;
 for(const id of ids){const c=PLANTS[id];power+=c.power;if(c.type==='hybrid')hybrid+=c.fuel;else if(c.type!=='green')use[c.type]+=c.fuel;}
 if(hybridCoal===undefined)hybridCoal=Math.min(hybrid,Math.max(0,p.fuel.coal-use.coal));
 if(!Number.isInteger(hybridCoal)||hybridCoal<0||hybridCoal>hybrid)fail('Choose a valid coal / oil split.');
 use.coal+=hybridCoal;use.oil+=hybrid-hybridCoal;
 if(RESOURCES.some(r=>use[r]>p.fuel[r]))fail('Not enough fuel to run these plants.');
 const powered=Math.min(power,p.cities.length);return {use,power,powered,income:income(powered),hybridCoal};
}
export function bestProduction(p) {
 let best={ids:[],...production(p,[])};
 for(let mask=1;mask<(1<<p.plants.length);mask++){
  const ids=p.plants.filter((_,i)=>mask&(1<<i));try{const r=production(p,ids);
   const cost=RESOURCES.reduce((s,t)=>s+r.use[t]*(t==='uranium'?3:1),0),old=RESOURCES.reduce((s,t)=>s+best.use[t]*(t==='uranium'?3:1),0);
   if(r.powered>best.powered||(r.powered===best.powered&&cost<old))best={ids,...r};
  }catch{}
 }return best;
}
export function buildQuote(G,pid,city) {
 const p=player(G,pid),m=MAPS[G.map],nodes=activeCities(G),allowed=new Set(nodes.map(c=>c.id));
 if(!p||!allowed.has(city))return {error:'This city is outside the playing area.'};
 if(p.cities.includes(city))return {error:'You already own a house here.'};
 const owners=G.players.filter(p=>p.cities.includes(city));if(owners.length>=G.step)return {error:`City full in Step ${G.step}.`};
 const house=10+owners.length*5;
 if(!p.cities.length)return {cost:house,house,connection:0,path:[city]};
 const dist=Object.fromEntries(nodes.map(c=>[c.id,Infinity])), prev={},visited=new Set();for(const c of p.cities)dist[c]=0;
 while(visited.size<nodes.length){let u=null;for(const c of allowed)if(!visited.has(c)&&(u===null||dist[c]<dist[u]))u=c;
  if(u===null||!Number.isFinite(dist[u]))break;visited.add(u);if(u===city)break;
  for(const [a,b,w] of m.edges){const v=a===u?b:b===u?a:null;if(v===null||!allowed.has(v))continue;if(dist[u]+w<dist[v]){dist[v]=dist[u]+w;prev[v]=u;}}
 }
 if(!Number.isFinite(dist[city]))return {error:'No route through the selected regions.'};
 const path=[city];while(prev[path[0]]!==undefined)path.unshift(prev[path[0]]);
 return {cost:house+dist[city],house,connection:dist[city],path};
}
function draw(G) {
 if(!G.deck.length)return;
 const id=G.deck.shift();
 if(id===99){G.pending3=true;shuffle(G.deck);if(G.phase==='auction')G.market.push(99);else {if(G.market.length)G.removed.push(G.market.shift());G.reduced3=true;}log(G,'Step 3 card drawn. Step 3 starts next phase.');}
 else if(id<=maxCities(G)){G.removed.push(id);draw(G);}
 else G.market.push(id);
 G.market.sort((a,b)=>a-b);
}
function removeLow(G) {const i=G.market.findIndex(x=>x!==99);if(i>=0){G.removed.push(G.market.splice(i,1)[0]);draw(G);}}
function purge(G) {while(G.market.some(x=>x!==99&&x<=maxCities(G))){const i=G.market.findIndex(x=>x!==99&&x<=maxCities(G));G.removed.push(G.market.splice(i,1)[0]);draw(G);}}
function enter3(G) {
 if(!G.pending3)return;
 G.market=G.market.filter(x=>x!==99);if(!G.reduced3&&G.market.length)G.removed.push(G.market.shift());G.reduced3=false;
 G.step=3;G.pending3=false;log(G,'Step 3: three houses per city; every market plant is available.');
}
function nextAuction(G) {
 G.auction=null;G.discard=null;
 const next=G.order.find(id=>!G.done.includes(id));
 if(next){G.turn=next;return;}
 if(!G.sold)removeLow(G);
 enter3(G);if(G.round===1)sortOrder(G);
 G.phase='resources';G.done=[];G.turn=G.order.at(-1);log(G,'Buy resources, in reverse player order.');
}
function award(G) {
 const a=G.auction,p=player(G,a.leader);p.money-=a.bid;p.plants.push(a.plant);G.done.push(p.id);G.sold++;
 G.market.splice(G.market.indexOf(a.plant),1);draw(G);
 log(G,`${p.name} bought plant ${a.plant} for ${a.bid} Elektro.`);
 if(p.plants.length>CONFIG[G.players.length].limit){G.discard={pid:p.id,newPlant:a.plant};G.turn=p.id;G.auction=null;}
 else nextAuction(G);
}
function nextBidder(G,from) {
 const a=G.auction;if(a.active.length===1){award(G);return;}
 const index=G.players.findIndex(p=>p.id===from);
 for(let k=1;k<=G.players.length;k++){const id=G.players[(index+k)%G.players.length].id;if(a.active.includes(id)&&id!==a.leader){G.turn=id;return;}}
}
function endBuild(G) {
 enter3(G);
 if(maxCities(G)>=CONFIG[G.players.length].end){
  for(const p of G.players)p.powered=bestProduction(p).powered;
  const rank=G.players.slice().sort((a,b)=>b.powered-a.powered||b.money-a.money||b.cities.length-a.cities.length),w=rank[0];
  G.winners=rank.filter(p=>p.powered===w.powered&&p.money===w.money&&p.cities.length===w.cities.length).map(p=>p.id);G.winner=w.id;G.phase='gameOver';
  log(G,`${G.winners.map(id=>player(G,id).name).join(' & ')} ${G.winners.length>1?'win':'wins'} with ${w.powered} cities powered.`);return;
 }
 if(G.step===1&&maxCities(G)>=CONFIG[G.players.length].step2){G.step=2;removeLow(G);log(G,'Step 2: two houses per city.');enter3(G);}
 G.phase='bureaucracy';G.done=[];G.turn=G.order[0];log(G,'Run your plants and collect income.');
}
function endRound(G) {
 RESOURCES.forEach((r,i)=>{const held=G.players.reduce((s,p)=>s+p.fuel[r],0);G.stock[r]+=Math.min(REFILL[G.players.length][G.step-1][i],TOTAL[r]-held-G.stock[r]);});
 if(G.step<3){if(G.market.length)G.deck.push(G.market.pop());draw(G);}else removeLow(G);
 enter3(G);G.round++;sortOrder(G);G.done=[];G.sold=0;G.phase='auction';G.turn=G.order[0];log(G,`Round ${G.round}. Player order updated; auctions open.`);
}
function advance(G) {
 const list=G.phase==='bureaucracy'?G.order:G.order.slice().reverse();G.done.push(G.turn);
 const next=list.find(id=>!G.done.includes(id));if(next){G.turn=next;return;}
 if(G.phase==='resources'){G.phase='building';G.done=[];G.turn=G.order.at(-1);log(G,'Build cities, in reverse player order.');}
 else if(G.phase==='building')endBuild(G);else endRound(G);
}
function apply(G,pid,a) {
 const p=player(G,pid);if(!p)fail('You are not a player.');if(G.phase==='gameOver')fail('Game over.');if(G.turn!==pid)fail('It is not your turn.');
 if(G.discard){
  if(a.type!=='discard'||!p.plants.includes(a.plant)||a.plant===G.discard.newPlant)fail('Scrap one of your older plants.');
  const keep=p.plants.filter(id=>id!==a.plant),fuel=a.keep??p.fuel;
  if(!storage(keep,fuel)||RESOURCES.some(r=>fuel[r]>p.fuel[r]))fail('Keep only fuel that fits in the remaining plants.');
  p.plants=keep;p.fuel=Object.fromEntries(RESOURCES.map(r=>[r,fuel[r]]));G.removed.push(a.plant);log(G,`${p.name} scrapped plant ${a.plant}.`);nextAuction(G);
 } else if(G.phase==='auction'){
  if(G.auction){
   if(a.type==='bid'){if(!Number.isSafeInteger(a.amount)||a.amount<=G.auction.bid||a.amount>p.money)fail('Bid above the current offer, within your cash.');G.auction.bid=a.amount;G.auction.leader=pid;log(G,`${p.name} bid ${a.amount} Elektro.`);}
   else if(a.type==='pass'){G.auction.active=G.auction.active.filter(id=>id!==pid);log(G,`${p.name} passed in this auction.`);}else fail('Bid or pass.');nextBidder(G,pid);
  }else if(a.type==='auction'){
   if(!currentMarket(G).includes(a.plant))fail('Select a current-market plant.');const bid=a.amount??a.plant;
   if(!Number.isSafeInteger(bid)||bid<a.plant||bid>p.money)fail('Invalid opening bid.');
   G.auction={plant:a.plant,bid,leader:pid,active:G.players.map(p=>p.id).filter(id=>!G.done.includes(id))};log(G,`${p.name} offered ${bid} for plant ${a.plant}.`);nextBidder(G,pid);
  }else if(a.type==='pass'){
   if(G.round===1)fail('Everyone must buy a plant in round 1.');G.done.push(pid);log(G,`${p.name} skipped buying a plant this round.`);nextAuction(G);
  }else fail('Choose a plant or pass.');
 }else if(G.phase==='resources'){
  if(a.type==='buy'){
   if(!RESOURCES.includes(a.resource)||!Number.isSafeInteger(a.count)||a.count<1)fail('Choose a resource and quantity.');const r=a.resource;
   if(a.count>G.stock[r])fail('Not enough resources on the market.');const fuel={...p.fuel,[r]:p.fuel[r]+a.count};if(!storage(p.plants,fuel))fail('Your plants cannot store that much fuel.');
   let cost=0;for(let i=0;i<a.count;i++)cost+=price(r,G.stock[r]-i);if(cost>p.money)fail('Not enough Elektro.');
   p.money-=cost;p.fuel=fuel;G.stock[r]-=a.count;log(G,`${p.name} bought ${a.count} ${r} for ${cost} Elektro.`);
  }else if(a.type==='done')advance(G);else fail('Buy resources or finish.');
 }else if(G.phase==='building'){
  if(a.type==='build'){
   const q=buildQuote(G,pid,a.city);if(q.error)fail(q.error);if(q.cost>p.money)fail('Not enough Elektro.');p.money-=q.cost;p.cities.push(a.city);log(G,`${p.name} connected ${MAPS[G.map].cities[+a.city].name} for ${q.cost} Elektro.`);purge(G);
  }else if(a.type==='done')advance(G);else fail('Build a city or finish.');
 }else if(G.phase==='bureaucracy'){
  if(a.type!=='power')fail('Select plants to run.');const run=production(p,a.plants,a.hybridCoal);for(const r of RESOURCES)p.fuel[r]-=run.use[r];p.powered=run.powered;p.earned=run.income;p.money+=run.income;log(G,`${p.name} powered ${run.powered} cities and earned ${run.income} Elektro.`);advance(G);
 }
}
export function act(G,pid,a) {
 if(!a||typeof a!=='object')fail('Invalid action.');
 // Invalid or stale network actions must never partially mutate the authoritative state.
 const next=structuredClone(G);apply(next,pid,a);next.seq++;Object.assign(G,next);return G;
}
export function viewFor(G,pid) {
 const v=structuredClone(G);delete v.deck;delete v.removed;v.deckCount=G.deck.length;v.me=G.players.findIndex(p=>p.id===pid);v.waiting=waitingOn(G);
 for(const p of v.players)if(p.id!==pid&&G.phase!=='gameOver')p.money=null;
 v.quotes=Object.fromEntries(activeCities(G).map(c=>[c.id,buildQuote(G,pid,c.id)]));return v;
}
function keepFuel(p,plants) {
 const f=emptyFuel();for(const r of ['uranium','garbage','coal','oil'])for(let i=0;i<p.fuel[r];i++){f[r]++;if(!storage(plants,f)){f[r]--;break;}}return f;
}
export function smartAction(G,pid) {
 if(!waitingOn(G).includes(pid))return null;const p=player(G,pid);
 if(G.discard){const id=p.plants.filter(x=>x!==G.discard.newPlant).sort((a,b)=>PLANTS[a].power-PLANTS[b].power||b-a)[0];return {type:'discard',plant:id,keep:keepFuel(p,p.plants.filter(x=>x!==id))};}
 if(G.phase==='auction'){
  if(G.auction)return {type:'pass'};
  const max=p.plants.reduce((s,id)=>s+PLANTS[id].power,0),worst=Math.min(...p.plants.map(id=>PLANTS[id].power));
  const candidates=currentMarket(G).filter(id=>id<=p.money&&(G.round===1||((p.plants.length<CONFIG[G.players.length].limit||PLANTS[id].power>worst)&&max<CONFIG[G.players.length].end+3&&id<=p.money*.58)));
  const id=candidates.sort((a,b)=>G.round===1?a-b:(PLANTS[b].power/(b+10)-PLANTS[a].power/(a+10)))[0];
  return id?{type:'auction',plant:id}:{type:'pass'};
 }
 if(G.phase==='resources'){
  const need=emptyFuel();let hy=0;for(const id of p.plants){const c=PLANTS[id];if(c.type==='hybrid')hy+=c.fuel;else if(c.type!=='green')need[c.type]+=c.fuel;}
  for(const r of RESOURCES)if(p.fuel[r]<need[r]&&G.stock[r]&&price(r,G.stock[r])<=p.money&&storage(p.plants,{...p.fuel,[r]:p.fuel[r]+1}))return {type:'buy',resource:r,count:1};
  if(Math.max(0,p.fuel.coal-need.coal)+Math.max(0,p.fuel.oil-need.oil)<hy){for(const r of ['coal','oil'].sort((a,b)=>(price(a,G.stock[a])??99)-(price(b,G.stock[b])??99)))if(G.stock[r]&&price(r,G.stock[r])<=p.money&&storage(p.plants,{...p.fuel,[r]:p.fuel[r]+1}))return {type:'buy',resource:r,count:1};}
  return {type:'done'};
 }
 if(G.phase==='building'){
  const capacity=p.plants.reduce((s,id)=>s+PLANTS[id].power,0),target=Math.max(1,Math.min(CONFIG[G.players.length].end,capacity));
  if(p.cities.length<target){const qs=activeCities(G).map(c=>({city:c.id,...buildQuote(G,pid,c.id)})).filter(q=>!q.error&&q.cost<=p.money).sort((a,b)=>a.cost-b.cost);if(qs.length)return {type:'build',city:qs[0].city};}
  return {type:'done'};
 }
 const b=bestProduction(p);return {type:'power',plants:b.ids,hybridCoal:b.hybridCoal};
}
export const autoAction=smartAction;

// ---------------------------------------------------------------- the table voted a player who left out of the game
// Their cities stay on the map; the server passes for them at once (round 1 makes everyone buy a plant, so the cheapest).
export function idleAction(G,pid){
 if(!waitingOn(G).includes(pid))return null;
 if(G.discard||(G.phase==='auction'&&!G.auction&&G.round===1))return smartAction(G,pid);
 if(G.phase==='auction')return{type:'pass'};
 return G.phase==='bureaucracy'?{type:'power',plants:[]}:{type:'done'};
}
