// Risk world domination on the original 47-territory Earth map (earth.js).
import { EARTH as MAP } from './earth.js';
export const NT=MAP.terr.length;
export const MIN_PLAYERS=2, MAX_PLAYERS=6, CRATE_CAP=5;
export const START={2:40,3:35,4:30,5:25,6:20};
export const MAPS=['world'], GOALS=['all'];
export const mapIdOf=()=> 'world', goalOf=()=> 'all', sizeOf=()=>NT, mostOf=()=>NT;
export const startArmies=(_,n)=>START[n], mapOf=()=>MAP;
export const tradeValue=k=>k<6?[4,6,8,10,12,15][k]:15+5*(k-5);
// One card per territory plus two wilds. Symbols cycle through each region in turn so every region gets a mix (16 drone, 16 mech, 15 railgun).
export const SYMBOLS=['drone','mech','railgun'];
const ORDER=MAP.regions.flatMap(r=>r.terrs), SYM=Array(NT);ORDER.forEach((t,i)=>SYM[t]=SYMBOLS[i%3]);
export const CARDS=Array.from({length:NT+2},(_,id)=>({id,t:id<NT?id:null,symbol:id<NT?SYM[id]:'wild'}));
const fail=m=>{throw Error(m);}, check=(b,m)=>{if(!b) fail(m);};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const pid=(G,i=G.cur)=>G.players[i]?.id;
export const owned=(G,i)=>G.owner.flatMap((o,t)=>o===i?[t]:[]);
export const activeIdx=G=>G.players.flatMap((p,i)=>G.status[p.id]==='in'?[i]:[]);
export const regionsHeld=(G,i)=>MAP.regions.filter(r=>r.terrs.every(t=>G.owner[t]===i));
export const income=(G,i)=>Math.max(3,Math.floor(owned(G,i).length/3))+regionsHeld(G,i).reduce((s,r)=>s+r.bonus,0);
export const foes=(G,t)=>MAP.terr[t].adj.filter(j=>G.owner[j]!==G.owner[t]);
export const reach=(G,t)=>new Set(MAP.terr[t].adj.filter(j=>G.owner[j]===G.owner[t]));
export const waitingOn=G=>G.phase==='gameOver'?[]:[pid(G,G.phase==='defend'?G.battle.defender:G.cur)];
export const timerKey=G=>String(G.seq);
const note=(G,msg,p=G.cur)=>{G.log.unshift({msg,p});G.log.length=Math.min(G.log.length,40);};
const last=(G,kind,data={})=>G.last={n:++G.n,kind,pid:pid(G),...data};
export function newGame(players){
 const n=players.length;check(n>=2&&n<=6,'Risk needs 2–6 players.');check(new Set(players.map(p=>p.id)).size===n,'Player IDs must be unique.');
 const first=Math.floor(Math.random()*n);
 const G={v:2,game:'risk',gameId:Math.random().toString(36).slice(2),seq:0,n:0,seed:0,mapId:'world',goal:'all',players:players.map(p=>({id:p.id,name:p.name})),status:Object.fromEntries(players.map(p=>[p.id,'in'])),hands:Object.fromEntries(players.map(p=>[p.id,[]])),deck:shuffle(CARDS.map(c=>c.id)),discard:[],owner:Array(NT).fill(-1),armies:Array(NT).fill(0),cur:first,first,round:1,phase:n===2?'setup':'claim',setupLeft:Array(n).fill(START[n]),setupBatch:2,pool:0,trades:0,captured:false,bonusUsed:false,pending:null,battle:null,out:[],last:null,winner:null,result:null,roll:null,log:[]};
 if(n===2){shuffle(Array.from({length:NT},(_,i)=>i)).forEach((t,i)=>{G.owner[t]=i%3===2?-1:i%3;G.armies[t]=1;});G.setupLeft=[0,1].map(i=>START[2]-G.owner.filter(o=>o===i).length);// Neutral also totals 40: its starting land, one army after each of your two-army batches, and any remainder on one neutral territory.
  const nt=G.owner.flatMap((o,t)=>o===-1?[t]:[]);G.armies[nt[0]]+=START[2]-nt.length-(G.setupLeft[0]+G.setupLeft[1])/2;}
 note(G,'Choose your starting positions.');return G;
}
const mustTrade=G=>G.hands[pid(G)].length>=(G.phase==='interrupt'?5:5);
export function validSet(ids){
 if(!Array.isArray(ids)||ids.length!==3||new Set(ids).size!==3||ids.some(i=>!Number.isInteger(i)||!CARDS[i]))return false;
 const s=ids.map(i=>CARDS[i].symbol);return s.includes('wild')||new Set(s).size===1||new Set(s).size===3;
}
export function sets(hand){const out=[];for(let i=0;i<hand.length;i++)for(let j=i+1;j<hand.length;j++)for(let k=j+1;k<hand.length;k++){const a=[hand[i],hand[j],hand[k]];if(validSet(a))out.push(a);}return out;}
function startTurn(G){G.placementStarted=false;G.phase='reinforce';G.pool=income(G,G.cur);G.captured=false;G.bonusUsed=false;G.pending=null;G.battle=null;G.roll=null;note(G,`${G.players[G.cur].name} receives ${G.pool} armies`);last(G,'turn',{pool:G.pool,round:G.round});}
function setupNext(G){G.cur=(G.cur+1)%G.players.length;if(G.setupLeft.every(n=>n===0)){G.cur=G.first;startTurn(G);}else{while(!G.setupLeft[G.cur])G.cur=(G.cur+1)%G.players.length;G.setupBatch=Math.min(2,G.setupLeft[G.cur]);}}
function draw(G){if(!G.captured)return;if(!G.deck.length)G.deck=shuffle(G.discard.splice(0));if(G.deck.length)G.hands[pid(G)].push(G.deck.pop());G.captured=false;}
function nextTurn(G){draw(G);do{G.cur=(G.cur+1)%G.players.length;if(G.cur===G.first)G.round++;}while(G.status[pid(G)]!=='in');startTurn(G);}
function victory(G){if(activeIdx(G).length!==1)return false;G.phase='gameOver';G.winner=pid(G);G.pending=null;G.battle=null;const order=[G.winner,...G.out.slice().reverse()];G.result={winners:[G.winner],goal:'all',rows:order.map(id=>{const i=G.players.findIndex(p=>p.id===id);return{pid:id,status:G.status[id],provinces:owned(G,i).length,armies:owned(G,i).reduce((s,t)=>s+G.armies[t],0)};})};last(G,'victory',{winner:G.winner,over:true});return true;}
function afterMove(G){G.pending=null;if(victory(G))return;G.phase=G.forceTrade?'interrupt':'attack';if(G.forceTrade)G.placementStarted=false;G.forceTrade=false;}
const dice=n=>Array.from({length:n},()=>1+Math.floor(Math.random()*6)).sort((a,b)=>b-a);
function resolve(G,nd){
 const {from,to,na}=G.battle, def=G.owner[to], A=dice(na),D=dice(nd);let al=0,dl=0;
 for(let i=0;i<Math.min(na,nd);i++){if(A[i]>D[i])dl++;else al++;}
 G.armies[from]-=al;G.armies[to]-=dl;G.roll={from,to,att:G.cur,def,A,D,al,dl,count:1};G.battle=null;G.phase='attack';
 last(G,'battle',{from,to,def,A,D,won:G.armies[to]===0,lost:al,killed:dl,rolls:1});
 if(G.armies[to]!==0)return;
 G.owner[to]=G.cur;G.captured=true;note(G,`${G.players[G.cur].name} takes ${MAP.terr[to].name}`);
 if(def>=0&&!owned(G,def).length){const dp=pid(G,def);G.status[dp]='out';G.out.push(dp);G.hands[pid(G)].push(...G.hands[dp]);G.hands[dp]=[];G.last.wiped=dp;G.forceTrade=G.hands[pid(G)].length>=6;}
 G.pending={from,to,min:na,max:G.armies[from]-1};G.phase='move';
 if(G.pending.min===G.pending.max){const n=G.pending.min;G.armies[from]-=n;G.armies[to]+=n;afterMove(G);}
}
// Validate on a copy: rejected network actions cannot partially mutate authoritative state.
export function act(G,id,a){const next=structuredClone(G);apply(next,id,a);Object.assign(G,next);return G;}
function apply(G,id,a){
 check(a&&typeof a==='object','Unknown action.');check(waitingOn(G).includes(id),'It is not your move.');
 if(a.type==='auto'){const b=smartAction(G,id);check(b&&b.type!=='auto','No automatic action.');return apply(G,id,b);}
 const me=G.cur, int=Number.isInteger, territory=t=>int(t)&&t>=0&&t<NT;
 switch(a.type){
 case 'claim':check(G.phase==='claim'&&territory(a.t)&&G.owner[a.t]===-1,'Choose an unclaimed territory.');G.owner[a.t]=me;G.armies[a.t]=1;G.setupLeft[me]--;last(G,'place',{t:a.t,k:1});G.cur=(me+1)%G.players.length;if(!G.owner.includes(-1)){G.phase='setup';G.cur=G.first;}break;
 case 'place':{
  check(territory(a.t),'Unknown territory.');
  if(G.phase==='neutral'){check(G.owner[a.t]===-1,'Place one army on neutral land.');G.armies[a.t]++;last(G,'place',{t:a.t,k:1});G.phase='setup';setupNext(G);break;}
  check(['setup','reinforce','interrupt'].includes(G.phase),'You cannot place armies now.');check(G.owner[a.t]===me,'Place on your own territory.');
  if(G.phase==='setup'){check(a.n===1,'Place one army at a time during setup.');G.armies[a.t]++;G.setupLeft[me]--;last(G,'place',{t:a.t,k:1});if(G.players.length===2){if(--G.setupBatch===0)G.phase='neutral';}else setupNext(G);break;}
  check(!mustTrade(G),'Trade cards before placing armies.');const n=a.n==='all'?G.pool:a.n;check(int(n)&&n>0&&n<=G.pool,'Invalid army count.');G.placementStarted=true;G.armies[a.t]+=n;G.pool-=n;last(G,'place',{t:a.t,k:n});if(!G.pool)G.phase='attack';break;
 }
 case 'trade':{
  check(['reinforce','interrupt'].includes(G.phase),'Trade at the start of your turn or after an elimination.');
  check(!G.placementStarted,'Trade before deploying reinforcements.');
  const h=G.hands[id], cs=a.cards;check(validSet(cs)&&cs.every(c=>h.includes(c)),'Choose a legal set of three cards from your hand.');
  check(G.phase!=='interrupt'||h.length>=5,'Elimination trading is finished.');
  const matches=G.bonusUsed?[]:cs.map(c=>CARDS[c].t).filter(t=>t!==null&&G.owner[t]===me);
  if(matches.length)check(matches.includes(a.bonus),'Choose an owned territory on one of the traded cards for +2 armies.');
  G.hands[id]=h.filter(c=>!cs.includes(c));G.discard.push(...cs);const v=tradeValue(G.trades++);G.pool+=v;
  if(matches.length){G.armies[a.bonus]+=2;G.bonusUsed=true;}
  last(G,'trade',{v,bonus:matches.length?a.bonus:null});note(G,`${G.players[me].name} trades a set for ${v} armies`);break;
 }
 case 'attack':{
  check(G.phase==='attack','Finish the current phase first.');const {from,to}=a;
  check(territory(from)&&territory(to)&&G.owner[from]===me&&G.owner[to]!==me&&MAP.terr[from].adj.includes(to),'Attack an adjacent enemy territory.');
  check(int(a.dice)&&a.dice>=1&&a.dice<=Math.min(3,G.armies[from]-1),'Choose 1–3 attacking dice, leaving one army behind.');
  G.battle={from,to,na:a.dice,defender:G.owner[to]<0?neutralDice(G,me):G.owner[to]};G.phase='defend';last(G,'challenge',{from,to});break;
 }
 case 'defend':check(G.phase==='defend'&&int(a.dice)&&a.dice>=1&&a.dice<=Math.min(2,G.armies[G.battle.to]),'Choose 1 or 2 defense dice.');resolve(G,a.dice);break;
 case 'move':{
  check(G.phase==='move'&&G.pending,'No capture to complete.');const p=G.pending,n=a.n==='max'?p.max:a.n;check(int(n)&&n>=p.min&&n<=p.max,`Move ${p.min}–${p.max} armies.`);G.armies[p.from]-=n;G.armies[p.to]+=n;last(G,'move',{from:p.from,to:p.to,k:n});afterMove(G);break;
 }
 case 'endAttack':check(G.phase==='attack','Finish the current phase first.');draw(G);G.phase='fortify';G.roll=null;last(G,'phase',{phase:'fortify'});break;
 case 'fortify':{
  const {from,to,n}=a;check(G.phase==='fortify','Fortify after attacking.');check(territory(from)&&territory(to)&&G.owner[from]===me&&G.owner[to]===me&&reach(G,from).has(to),'Fortify between adjacent owned territories.');check(int(n)&&n>0&&n<G.armies[from],'Leave one army behind.');G.armies[from]-=n;G.armies[to]+=n;nextTurn(G);break;
 }
 case 'end':check(['attack','fortify'].includes(G.phase),'Finish the current phase first.');nextTurn(G);break;
 default:fail('Unknown action.');
 }
 G.seq++;
}
// The table voted a player who left out of the game: their land turns neutral and keeps its armies. While the starting armies are
// still being placed the map can't lose a player, so the server restarts instead.
export const canRemove=(G,id)=>G.status[id]==='in'&&!['claim','setup','neutral','gameOver'].includes(G.phase);
export function removeSeat(G,id){
 const i=G.players.findIndex(p=>p.id===id),theirs=G.cur===i;
 G.status[id]='out';G.out.push(id);G.owner=G.owner.map(o=>o===i?-1:o);G.discard.push(...G.hands[id]);G.hands[id]=[];
 note(G,`${G.players[i].name} is out of the game; their land is neutral`);
 if(activeIdx(G).length===1){G.cur=activeIdx(G)[0];victory(G);}
 else if(theirs){const m=G.pending;if(m){G.armies[m.from]-=m.min;G.armies[m.to]+=m.min;}G.captured=false;G.battle=null;G.pending=null;G.forceTrade=false;nextTurn(G);}
 else{if(G.phase==='defend'&&G.battle.defender===i)G.battle.defender=neutralDice(G,G.cur);last(G,'removed');}
 G.seq++;
}
// someone else at the table rolls for neutral land
function neutralDice(G,me){const n=G.players.length;for(let k=1;k<n;k++){const j=(me+k)%n;if(G.status[pid(G,j)]==='in')return j;}return me;}
export function viewFor(G,id){
 const me=G.players.findIndex(p=>p.id===id);
 return {v:G.v,game:G.game,gameId:G.gameId,seq:G.seq,mapId:'world',goal:'all',seed:0,settings:{map:'world',goal:'all'},phase:G.phase,round:G.round,me,cur:G.cur,turn:waitingOn(G)[0]||pid(G),waiting:waitingOn(G),pool:G.pool,trades:G.trades,nextTrade:tradeValue(G.trades),pending:structuredClone(G.pending),battle:structuredClone(G.battle),owner:G.owner.slice(),armies:G.armies.slice(),roll:structuredClone(G.roll),setupLeft:G.setupLeft.slice(),setupBatch:G.setupBatch,placementStarted:G.placementStarted,bonusUsed:G.bonusUsed,mustTrade:['reinforce','interrupt'].includes(G.phase)&&mustTrade(G),hand:(G.hands[id]||[]).map(c=>({...CARDS[c]})),players:G.players.map((p,i)=>({...p,status:G.status[p.id],crates:G.hands[p.id].length,provinces:owned(G,i).length,armies:owned(G,i).reduce((s,t)=>s+G.armies[t],0),income:G.status[p.id]==='in'?income(G,i):0})),log:G.log.slice(),last:structuredClone(G.last),winner:G.winner,result:structuredClone(G.result)};
}
const strongest=(G,ts)=>ts.reduce((a,b)=>G.armies[b]>G.armies[a]?b:a,ts[0]);
function basic(G,id){
 if(!waitingOn(G).includes(id))return null;
 if(G.phase==='claim')return{type:'claim',t:G.owner.findIndex(o=>o===-1)};
 if(G.phase==='neutral')return{type:'place',t:G.owner.findIndex(o=>o===-1),n:1};
 if(G.phase==='setup')return{type:'place',t:strongest(G,owned(G,G.cur)),n:1};
 if(G.phase==='defend')return{type:'defend',dice:Math.min(2,G.armies[G.battle.to])};
 if(G.phase==='move')return{type:'move',n:G.pending.max};
 if(['reinforce','interrupt'].includes(G.phase)){
  const ss=sets(G.hands[id]);if(!G.placementStarted&&ss.length&&(G.phase==='reinforce'||G.hands[id].length>=5)){const cards=ss[0],bonus=G.bonusUsed?undefined:cards.map(c=>CARDS[c].t).find(t=>t!==null&&G.owner[t]===G.cur);return{type:'trade',cards,bonus};}
  const border=owned(G,G.cur).filter(t=>foes(G,t).length);return{type:'place',t:strongest(G,border.length?border:owned(G,G.cur)),n:G.pool};
 }
 return null;
}
export function smartAction(G,id){return basic(G,id)||(waitingOn(G).includes(id)?{type:'end'}:null);}
export const autoAction=smartAction;
export function botAction(G,id){
 const b=basic(G,id);if(b)return b;if(!waitingOn(G).includes(id))return null;
 if(G.phase==='attack'){
  let best=null,score=-Infinity;for(const from of owned(G,G.cur))for(const to of foes(G,from)){
   // Attack with a clear edge, or a smaller edge from a big stack so evenly matched bots can't stall forever.
   const s=G.armies[from]-G.armies[to];if((s>1||(s>0&&G.armies[from]>=4))&&s>score){score=s;best={type:'attack',from,to,dice:Math.min(3,G.armies[from]-1)};}}
  return best||{type:'endAttack'};
 }
 if(G.phase==='fortify')for(const from of owned(G,G.cur))if(G.armies[from]>1&&!foes(G,from).length){const ts=[...reach(G,from)].filter(t=>foes(G,t).length);if(ts.length)return{type:'fortify',from,to:strongest(G,ts),n:G.armies[from]-1};}
 return{type:'end'};
}
