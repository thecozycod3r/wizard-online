import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as E from '../engine.js';
const data=JSON.parse(readFileSync(new URL('../catalog.json',import.meta.url)));
E.setCatalog(data);
const base=data.packs.find(p=>p.group==='Base edition');
assert.equal(base.black.length,90);assert.equal(base.white.length,510);
assert.equal(data.packs.length,42);assert(data.packs.every(p=>!/weed|pride|family/i.test(p.name)));
for(const p of data.packs)for(const k of ['black','white'])for(const id of p[k])assert.equal(E.card(id).kind,k);
const players=n=>Array.from({length:n},(_,i)=>({id:`p${i}`,name:`Player ${i}`}));
const settings={packs:[base.id],target:5};
let G=E.newGame(players(4),settings);
function rejects(pid,a){let before=JSON.stringify(G);assert.throws(()=>E.act(G,pid,a));assert.equal(JSON.stringify(G),before);}
rejects('outsider',{type:'next'});rejects('p0',{type:'submit',cards:[]});rejects('p1',{type:'choose',entry:'x'});rejects('p1',{type:'submit',cards:['nope']});
const first=E.waitingOn(G)[0];E.act(G,first,E.smartAction(G,first));rejects(first,E.smartAction(G,'p2'));
for(const p of players(4)){const v=E.viewFor(G,p.id);assert(!('hands' in v));assert(!('submissions' in v));assert.equal(v.entries.length,0);assert.equal(v.hand.length,G.hands[p.id].length);}
while(G.phase==='submit'){const p=E.waitingOn(G)[0];E.act(G,p,E.smartAction(G,p));}
for(const e of E.viewFor(G,'p0').entries)assert(!('pid' in e));
rejects('p1',{type:'choose',entry:G.entries[0].id});rejects('p0',{type:'choose',entry:'bad'});
// Rehydrated state rebuilds the exact same seeded draw order, as on host failover.
const restored=structuredClone(G);const a={type:'choose',entry:G.entries[0].id};E.act(G,'p0',a);E.act(G,'p0',{type:'next'});E.setCatalog(data);E.act(restored,'p0',a);E.act(restored,'p0',{type:'next'});assert.deepEqual(restored,G);
const presets=[[base.id],data.packs.filter(p=>p.group!=='Themed packs').map(p=>p.id),data.packs.map(p=>p.id)];
let games=0;
for(const ids of presets)for(const n of [4,6,8,12])for(let i=0;i<10;i++){
 G=E.newGame(players(n),{packs:ids,target:5});let steps=0;
 while(G.phase!=='gameOver'&&steps++<1500){
  const all=Object.values(G.hands).flat().concat(Object.values(G.submissions).flatMap(s=>s.cards));assert.equal(new Set(all).size,all.length);
  if(G.phase==='roundOver')E.act(G,'p0',{type:'next'});else{const p=E.waitingOn(G)[0];assert(p);E.act(G,p,E.smartAction(G,p));}
 }
 assert.equal(G.phase,'gameOver');assert.equal(G.scores[G.result.winners[0]],5);assert(JSON.stringify(G).length<100000);games++;
}
assert.throws(()=>E.newGame(players(4),{packs:[]}));
// Explicitly exercise ordered Pick 3 / Draw 2.
const triple=data.cards.find(c=>c.pick===3&&c.draw===2);
G=E.newGame(players(4),settings);G.prompt=triple.id;const hand=G.hands.p1.slice(0,3).reverse();rejects('p1',{type:'submit',cards:[hand[0],hand[0],hand[0]]});E.act(G,'p1',{type:'submit',cards:hand});assert.deepEqual(E.viewFor(G,'p1').ownSubmission.map(c=>c.id),hand);
// Round-tagged "next": a stale press after the round already advanced is rejected without changing state.
G=E.newGame(players(4),settings);while(G.phase==='submit'){const p=E.waitingOn(G)[0];E.act(G,p,E.smartAction(G,p));}
E.act(G,'p0',{type:'choose',entry:G.entries[0].id});const r=G.round;
rejects('p1',{type:'next',round:r-1});E.act(G,'p1',{type:'next',round:r});assert.equal(G.round,r+1);
assert.throws(()=>E.act(G,'p2',{type:'next',round:r}),/already started/);
// Deck recycling: three ~25-response packs (just over the 4-player minimum) cycle both decks many times without ever
// dealing a card that is still held or on the table, and the game still finishes.
const small=['2000s Nostalgia Pack','Climate Catastrophe Pack'].map(n=>data.packs.find(p=>p.name===n).id);
assert.throws(()=>E.newGame(players(4),{packs:small}),/responses/);assert.throws(()=>E.newGame(players(3),settings),/4–12/);
const third=data.packs.find(p=>!small.includes(p.id)&&p.white.length>=20&&p.white.length<=32).id,tiny=[...small,third];
G=E.newGame(players(4),{packs:tiny,target:10});let st=0;
while(G.phase!=='gameOver'&&st++<2000){if(G.phase==='roundOver'){E.act(G,'p0',{type:'next'});continue;}const p=E.waitingOn(G)[0];E.act(G,p,E.smartAction(G,p));const all=Object.values(G.hands).flat().concat(Object.values(G.submissions).flatMap(s=>s.cards));assert.equal(new Set(all).size,all.length);}
assert.equal(G.phase,'gameOver');assert(G.w>E.pool(tiny).white.length,'response deck wrapped');assert(G.b>E.pool(tiny).black.length,'prompt deck wrapped');
console.log(`PASS: ${games} complete games; 4–12 players; international/expansions/full curated catalog; privacy, invalid moves, ordered answers, failover, catalog references.`);
