// Pure rules engine. Catalog stays local; only seed, cursors and active cards travel over the room channel.
export const MIN_PLAYERS=4, MAX_PLAYERS=12, MIN_LEFT=3;
let C=new Map(), P=new Map(), cache=new Map();
export function setCatalog(data){C=new Map(data.cards.map(c=>[c.id,c]));P=new Map(data.packs.map(p=>[p.id,p]));cache.clear();}
export const card=id=>C.get(id);
export function pool(ids){const black=new Set(),white=new Set();for(const id of ids){const p=P.get(id);if(!p)throw Error('Unknown pack. Reload the page to update the catalog.');p.black.forEach(x=>black.add(x));p.white.forEach(x=>white.add(x));}return {black:[...black],white:[...white]};}
function random(seed){let a=seed>>>0;return()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
function shuffle(a,r=Math.random){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function decks(G){const key=G.gameId;if(!cache.has(key)){const p=pool(G.settings.packs),r=random(G.seed);cache.set(key,{black:shuffle(p.black,r),white:shuffle(p.white,r)});if(cache.size>8)cache.delete(cache.keys().next().value);}return cache.get(key);}
function drawWhite(G){const d=decks(G).white;const held=new Set(Object.values(G.hands).flat());Object.values(G.submissions).forEach(s=>s.cards.forEach(id=>held.add(id)));for(let i=0;i<d.length;i++){const id=d[G.w++%d.length];if(!held.has(id))return id;}throw Error('Not enough response cards. Add another pack.');}
const czar=G=>G.players[G.dealer].id;
function round(G){G.round++;G.phase='submit';G.submissions={};G.entries=[];G.winner=null;G.prompt=decks(G).black[G.b++%decks(G).black.length];const c=C.get(G.prompt);for(const p of G.players){const target=10+(p.id!==czar(G)?c.draw:0);while(G.hands[p.id].length<target)G.hands[p.id].push(drawWhite(G));}}
export function newGame(players,settings={}){
 if(players.length<MIN_PLAYERS||players.length>12||new Set(players.map(p=>p.id)).size!==players.length)throw Error('Choose 4–12 different players.');
 if(!Array.isArray(settings.packs)||!settings.packs.length)throw Error('Select at least one card set.');
 const p=pool(settings.packs);if(!p.black.length||p.white.length<players.length*12+4)throw Error(`Choose packs with at least one prompt and ${players.length*12+4} responses.`);
 const G={v:1,game:'cah',gameId:Math.random().toString(36).slice(2),seed:Math.floor(Math.random()*4294967296),seq:0,n:0,players:players.map(({id,name})=>({id,name})),settings:{packs:[...new Set(settings.packs)],target:[5,7,10].includes(+settings.target)?+settings.target:7},scores:Object.fromEntries(players.map(p=>[p.id,0])),hands:Object.fromEntries(players.map(p=>[p.id,[]])),submissions:{},dealer:0,round:0,b:0,w:0,history:[],last:{n:0,kind:'start'},result:null};round(G);return G;
}
export function waitingOn(G){return G.phase==='submit'?G.players.filter(p=>p.id!==czar(G)&&!G.submissions[p.id]).map(p=>p.id):G.phase==='judge'?[czar(G)]:[];}
export const timerKey=G=>`${G.round}.${G.phase}`;
export const pause=G=>G.phase==='roundOver'?{ms:15000,action:{type:'next'}}:null;
function reveal(G){G.entries=shuffle(G.players.filter(p=>p.id!==czar(G)).map(p=>({pid:p.id,cards:G.submissions[p.id].cards}))).map((e,i)=>({...e,id:`r${G.round}-${i}`}));G.phase='judge';}
function bump(G,kind){G.seq++;G.last={n:++G.n,kind};return G;}
export function act(G,pid,a){
 if(!G.players.some(p=>p.id===pid))throw Error('You are not at this table.');
 if(!a||typeof a!=='object')throw Error('Invalid move.');
 if(a.type==='submit'){
  if(G.phase!=='submit'||!waitingOn(G).includes(pid))throw Error('You cannot submit now.');
  const ids=a.cards,need=C.get(G.prompt).pick;
  if(!Array.isArray(ids)||ids.length!==need||new Set(ids).size!==need||!ids.every(id=>G.hands[pid].includes(id)))throw Error(`Choose ${need} different cards from your hand, in order.`);
  G.submissions[pid]={cards:ids.slice()};G.hands[pid]=G.hands[pid].filter(id=>!ids.includes(id));
  if(!waitingOn(G).length)reveal(G);
  return bump(G,G.phase==='judge'?'reveal':'submit');
 }
 if(a.type==='choose'){
  if(G.phase!=='judge'||pid!==czar(G))throw Error('Only the Card Czar chooses the winner.');
  const e=G.entries.find(e=>e.id===a.entry);if(!e)throw Error('Choose an answer on the table.');
  G.winner=e.pid;G.scores[e.pid]++;G.history.push({round:G.round,prompt:G.prompt,cards:e.cards.slice(),winner:e.pid});G.history=G.history.slice(-30);
  G.phase=G.scores[e.pid]>=G.settings.target?'gameOver':'roundOver';
  if(G.phase==='gameOver'){const rows=G.players.map(p=>({pid:p.id,points:G.scores[p.id]})).sort((a,b)=>b.points-a.points);G.result={rows,winners:[e.pid]};}
  return bump(G,G.phase);
 }
 if(a.type==='next'){
  if(G.phase!=='roundOver')throw Error(Number.isInteger(a.round)&&a.round<G.round?'The next round has already started.':'Finish this round first.');
  if(Number.isInteger(a.round)&&a.round!==G.round)throw Error('That round is already over.');G.dealer=(G.dealer+1)%G.players.length;round(G);return bump(G,'round');
 }
 throw Error('Unknown action.');
}
export function viewFor(G,pid){const reveal=G.phase==='roundOver'||G.phase==='gameOver';return {game:'cah',gameId:G.gameId,seq:G.seq,phase:G.phase,me:G.players.findIndex(p=>p.id===pid),players:G.players.map(p=>({...p,score:G.scores[p.id],submitted:!!G.submissions[p.id]})),settings:G.settings,round:G.round,czar:czar(G),prompt:C.get(G.prompt),hand:(G.hands[pid]||[]).map(id=>C.get(id)),submitted:!!G.submissions[pid],ownSubmission:(G.submissions[pid]?.cards||[]).map(id=>C.get(id)),entries:G.phase==='submit'?[]:G.entries.map(e=>({id:e.id,cards:e.cards.map(id=>C.get(id)),...(reveal?{pid:e.pid}: {})})),winner:reveal?G.winner:null,waiting:waitingOn(G),history:G.history.slice(),last:{...G.last},result:G.result};}
export function smartAction(G,pid){if(!waitingOn(G).includes(pid))return null;if(G.phase==='submit')return {type:'submit',cards:shuffle(G.hands[pid]).slice(0,C.get(G.prompt).pick)};if(G.phase==='judge')return {type:'choose',entry:G.entries[Math.floor(Math.random()*G.entries.length)].id};return null;}
export const autoAction=smartAction;

// ---------------------------------------------------------------- the table voted a player who left out of the game
export function removeSeat(G,pid){
 const i=G.players.findIndex(p=>p.id===pid),wasCzar=i===G.dealer;
 G.players.splice(i,1);delete G.scores[pid];delete G.hands[pid];delete G.submissions[pid];G.entries=G.entries.filter(e=>e.pid!==pid);
 if(i<G.dealer)G.dealer--;
 if(wasCzar){G.dealer%=G.players.length;round(G);}          // the next player reads a fresh prompt
 else if(G.phase==='submit'&&!waitingOn(G).length)reveal(G);
 else if(G.phase==='judge'&&!G.entries.length)round(G);
 bump(G,'removed');
}

// ---------------------------------------------------------------- someone joins while the game is on (server/table.js)
// JOIN: "now" = straight in; otherwise the phase between rounds, just before the next deal. They start on the lowest score.
export const JOIN='now',canAdd=G=>G.phase==='submit'&&G.players.length<MAX_PLAYERS&&decks(G).white.length>=(G.players.length+1)*12+4;
export function addSeat(G,p){
 G.scores[p.id]=Math.min(...Object.values(G.scores));G.players.push({id:p.id,name:p.name});G.hands[p.id]=[];
 while(G.hands[p.id].length<10+C.get(G.prompt).draw)G.hands[p.id].push(drawWhite(G));
 bump(G,'joined');
}
