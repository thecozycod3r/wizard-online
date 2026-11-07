import assert from 'node:assert/strict';
import * as E from '../engine.js';
import * as L from '../legacy-engine.js';
const players=n=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'Player '+i}));
const play=(G,a)=>E.act(G,E.waitingOn(G)[0],a);
const setup=n=>{const G=E.newGame(players(n));while(['claim','setup','neutral'].includes(G.phase))play(G,E.botAction(G,E.waitingOn(G)[0]));return G;};
const map=E.mapOf(E.newGame(players(3)));
assert.equal(map.terr.length,47);assert.deepEqual(map.regions.map(r=>r.terrs.length),[8,5,8,7,14,5]);assert.deepEqual(map.regions.map(r=>r.bonus),[3,2,4,3,6,2]);
assert.equal(map.terr.reduce((s,t)=>s+t.adj.length,0),172);
{const c={};for(const x of E.CARDS)c[x.symbol]=(c[x.symbol]||0)+1;assert.deepEqual(c,{drone:16,mech:16,railgun:15,wild:2});for(const r of map.regions)assert(new Set(r.terrs.map(t=>E.CARDS[t].symbol)).size===3||r.terrs.length<3);}
for(const t of map.terr)for(const j of t.adj)assert(map.terr[j].adj.includes(t.id));
for(let n=2;n<=6;n++){
 const G=setup(n);for(let i=0;i<n;i++)assert.equal(E.owned(G,i).reduce((s,t)=>s+G.armies[t],0),E.START[n]);
 if(n===2){assert.equal(E.owned(G,-1).length,15);assert.equal(E.owned(G,-1).reduce((s,t)=>s+G.armies[t],0),40);}
 const v=E.viewFor(G,G.players[0].id);assert(!('deck' in v));assert(!('hands' in v));
 const before=JSON.stringify(G);assert.throws(()=>E.act(G,'intruder',{type:'end'}));assert.equal(JSON.stringify(G),before);
}
{const by=s=>E.CARDS.filter(c=>c.symbol===s).map(c=>c.id),[d,m,r]=['drone','mech','railgun'].map(by),w=E.NT;
 assert(E.validSet([d[0],d[1],d[2]]));assert(E.validSet([d[0],m[0],r[0]]));assert(E.validSet([d[0],m[0],w]));assert(!E.validSet([d[0],d[1],m[0]]));assert(!E.validSet([d[0],d[0],w]));}
assert.deepEqual(Array.from({length:9},(_,i)=>E.tradeValue(i)),[4,6,8,10,12,15,20,25,30]);
{
 const G=setup(3),id=G.players[G.cur].id;G.hands[id]=[0,1,2,3,4];G.owner[0]=G.cur;
 const before=JSON.stringify(G);assert.throws(()=>play(G,{type:'place',t:0,n:1}));assert.equal(JSON.stringify(G),before);
 assert.throws(()=>play(G,{type:'trade',cards:[0,1,2],bonus:41}));assert.equal(JSON.stringify(G),before);
 const army=G.armies[0],pool=G.pool;play(G,{type:'trade',cards:[0,1,2],bonus:0});assert.equal(G.armies[0],army+2);assert.equal(G.pool,pool+4);assert.equal(G.hands[id].length,2);
 assert.equal(E.viewFor(G,'spectator').hand.length,0);assert.equal(E.viewFor(G,G.players[(G.cur+1)%3].id).hand.length,0);
}
function battle(){const G=setup(3);G.cur=0;G.phase='attack';G.owner[0]=0;G.owner[1]=1;G.armies[0]=8;G.armies[1]=2;return G;}
{
 const G=battle();play(G,{type:'attack',from:0,to:1,dice:3});assert.deepEqual(E.waitingOn(G),['p1']);
 const before=JSON.stringify(G);assert.throws(()=>E.act(G,'p0',{type:'defend',dice:2}));assert.equal(JSON.stringify(G),before);
 const rng=Math.random;try{Math.random=()=>.5;play(G,{type:'defend',dice:2});}finally{Math.random=rng;}
 assert.equal(G.armies[0],6);assert.equal(G.armies[1],2);assert.equal(G.phase,'attack');
}
{
 const G=battle();G.armies[1]=1;play(G,{type:'attack',from:0,to:1,dice:3});const rng=Math.random;let i=0;try{Math.random=()=>i++<3?.99:0;play(G,{type:'defend',dice:1});}finally{Math.random=rng;}
 assert.equal(G.phase,'move');assert.equal(G.pending.min,3);assert.throws(()=>play(G,{type:'move',n:2}));play(G,{type:'move',n:3});assert.equal(G.armies[1],3);assert.equal(G.armies[0],5);
 const id=G.players[G.cur].id;play(G,{type:'endAttack'});assert.equal(G.hands[id].length,1);play(G,{type:'end'});assert.equal(G.hands[id].length,1);
}
{
 const G=battle();G.owner=G.owner.map(o=>o===1?2:o);G.owner[1]=1;G.armies[1]=1;G.hands.p0=[0,1,2];G.hands.p1=[3,4,5];
 play(G,{type:'attack',from:0,to:1,dice:3});const rng=Math.random;let i=0;try{Math.random=()=>i++<3?.99:0;play(G,{type:'defend',dice:1});}finally{Math.random=rng;}
 play(G,{type:'move',n:3});assert.equal(G.phase,'interrupt');assert.equal(G.hands.p0.length,6);assert.equal(G.status.p1,'out');
 assert.throws(()=>play(G,{type:'attack',from:0,to:1,dice:1}));play(G,{type:'trade',cards:[0,1,2],bonus:0});assert.equal(G.hands.p0.length,3);assert.throws(()=>play(G,{type:'trade',cards:[3,4,5]}));play(G,{type:'place',t:0,n:'all'});assert.equal(G.phase,'attack');
}
{
 const G=setup(3);G.phase='fortify';G.cur=0;G.owner[0]=G.owner[2]=0;G.armies[0]=4;assert.throws(()=>play(G,{type:'fortify',from:0,to:2,n:2}));G.owner[1]=0;play(G,{type:'fortify',from:0,to:1,n:2});assert.equal(G.armies[0],2);
}
{
 const G=L.newGame(players(3),{map:'isles'});assert.equal(E.mapOf(G).terr.length,30);play(G,E.botAction(G,E.waitingOn(G)[0]));assert.equal(G.v,1);
}
let steps=0;
for(let n=2;n<=6;n++)for(let g=0;g<4;g++){
 const G=setup(n);let moves=0;
 while(G.phase!=='gameOver'){
  const id=E.waitingOn(G)[0],a=E.botAction(G,id);const before=G.armies.reduce((s,x)=>s+x,0);play(G,a);
  assert(G.armies.every((x,t)=>Number.isInteger(x)&&(x>=1||(G.phase==='move'&&t===G.pending.to))));
  if(a.type==='defend')assert.equal(before-G.armies.reduce((s,x)=>s+x,0),G.roll.al+G.roll.dl);
  const cards=[...G.deck,...G.discard,...Object.values(G.hands).flat()];assert.equal(cards.length,E.CARDS.length);assert.equal(new Set(cards).size,E.CARDS.length);
  if(++moves>300000)throw Error(`Stalled ${n} players round ${G.round}`);
 }
 assert(G.winner);assert.equal(E.activeIdx(G).length,1);steps+=moves;
}
console.log('World map rules, setup 2–6, map graph, cards/privacy, combat, elimination, adjacent fortification, legacy dispatch and 20 full games passed;',steps,'moves');
