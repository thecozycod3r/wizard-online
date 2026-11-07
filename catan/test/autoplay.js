// A bot that genuinely tries to win (smartAction only ends turns, so a game with it never finishes).
// Runs in node (test/fullgame.mjs) and in the browser (open /catan/, then import this and call watch()).
const sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
export function greedy(E,G,p){
 if(!E.waitingOn(G).includes(p))return null;
 if(G.queue.length||G.phase==='setup'||G.phase==='roll')return E.smartAction(G,p);
 const acts=E.availableActions(G,p),pick=f=>acts.filter(o=>f(o.action)).map(o=>o.action);
 const pickOne=l=>l[(G.seq*7+G.turnNo)%l.length];
 for(const kind of ['city','settlement']){const l=pick(a=>a.type==='build'&&a.kind===kind);if(l.length)return pickOne(l);}
 const view=E.viewFor(G,p),card=view.cards.find(c=>c.playable&&c.card!=='vp');if(card)return{type:'play',id:card.id};
 const imp=pick(a=>a.type==='improve');if(imp.length)return imp[0];
 const act=pick(a=>a.type==='activate');if(act.length&&G.barbarian>=4)return act[0];
 const kn=pick(a=>a.type==='build'&&a.kind==='knight');if(G.raiders&&kn.length&&G.knights.filter(k=>k.pid===p).length<4)return pickOne(kn);
 const dev=pick(a=>a.type==='development');if(dev.length)return dev[0];
 const routes=pick(a=>a.type==='build'&&(a.kind==='road'||a.kind==='ship'));if(routes.length&&G.builds.filter(b=>b.pid===p).length<9)return pickOne(routes);
 // bank whatever is spare into the scarcest thing a city or settlement still needs
 const h=G.hands[p],need=[{ore:3,wheat:2},{wood:1,brick:1,wool:1,wheat:1}].flatMap(c=>Object.entries(c).filter(([r,n])=>h[r]<n).map(([r])=>r)).filter(r=>G.bank[r]>0);
 if(need.length)for(const give of Object.keys(h)){const rate=E.tradeRate(G,p,give);if(h[give]>=rate+1&&!need.includes(give))return{type:'bank',give,get:need[0]};}
 return{type:'end'};
}
export function totals(E,G){const t={};for(const r of E.GOODS)t[r]=G.bank[r]+G.players.reduce((n,x)=>n+G.hands[x.id][r],0);return t;}
// One action with checks: cards conserved, and after a roll every player earned what the board says.
export function step(E,G,S){
 const p=E.waitingOn(G)[0],a=greedy(E,G,p),rolled=a.type==='roll',before=rolled?structuredClone(G.hands):null,bank=rolled?{...G.bank}:null;
 E.act(G,p,a);S.actions++;S.kinds[a.type==='build'?a.kind:a.type]=(S.kinds[a.type==='build'?a.kind:a.type]||0)+1;
 for(const[r,n]of Object.entries(totals(E,G)))if(n!==S.total[r])S.bad.push(`card count ${r} ${S.total[r]}→${n} after ${a.type}`);
 if(rolled){S.rolls++;S.pending=G.lastRoll.pending?{before,bank}:null;if(!S.pending)audit(E,G,S,before,bank);}
 else if(S.pending&&!G.lastRoll.pending){S.pending=null;}   // deferred past a discard or pillage: hands moved for other reasons
 return a;
}
function audit(E,G,S,before,bank){const r=G.lastRoll;if(r.total===7)return;
 for(const b of G.builds)for(const k of E.vHexes(b.v)){const t=G.tiles[k],res=E.TERRAIN[t?.terrain];if(!t?.land||t.mark!==r.total||k===G.robber||!res||res==='gold')continue;S.owed++;
  if(sum(G.hands[b.pid])-sum(before[b.pid])<1&&!r.short.length)S.bad.push(`roll ${r.total}: ${b.pid} owed from ${k} got nothing`);}
 for(const[id,c]of Object.entries(r.paid))for(const[g,n]of Object.entries(c))if(G.hands[id][g]-before[id][g]!==n)S.bad.push(`report says ${id} +${n} ${g}, hand moved ${G.hands[id][g]-before[id][g]}`);
}
export const stats=(E,G)=>({actions:0,rolls:0,owed:0,kinds:{},bad:[],total:totals(E,G),pending:null});
export const players=(n=4)=>['Rink','Sums','Dee','Mo','Asha','Ravi'].slice(0,n).map((name,i)=>({id:'p'+i,name}));

// Browser: play a whole game on the real board and UI. Progress in window.__watch.
export async function watch(mode,{seed=11,n=4,ms=25}={}){
 const T=window.__tide,W=window.__tideW,E=T.E,settings={seed,sea:mode==='sea',raiders:mode==='raiders',timer:0};
 const G=E.newGame(players(n),settings),S=stats(E,G),out=window.__watch={mode,running:true,ui:[],errors:[],S,G};
 const show=p=>{const prev=T.S.view;T.S.me=p;T.S.mode='game';T.S.lobby={players:G.players,settings};T.S.view=E.viewFor(G,p);T.cfg.onView(T.S.view,prev,T);
  if(T.S.view.last?.kind==='roll'&&T.S.view.last.n!==out.fx){out.fx=T.S.view.last.n;T.cfg.effect(T.S.view.last,T.S.view,prev,T);}T.render();};
 document.body.dataset.watch=mode;show(G.players[0].id);W.home(1);
 const pause=m=>new Promise(r=>setTimeout(r,m));
 for(let i=0;i<6000&&G.phase!=='gameOver';i++){
  try{const p=E.waitingOn(G)[0];const a=step(E,G,S);show(G.phase==='gameOver'?p:E.waitingOn(G)[0]);
   const v=T.S.view;for(const e of document.querySelectorAll('.resbar .res'))if(+e.querySelector('b').textContent!==v.hand[e.dataset.r])out.ui.push(`bar ${e.dataset.r} shows ${e.querySelector('b').textContent}, hand ${v.hand[e.dataset.r]}`);
   out.phase=G.phase;out.round=G.round;out.points=v.players.map(x=>`${x.name} ${x.points}`).join(' · ');out.line=document.querySelector('.rollline')?.innerText;
   await pause(a.type==='roll'?ms*8:ms);}catch(e){out.errors.push(String(e.stack||e));break;}
 }
 out.running=false;out.result=G.result;return out;
}
