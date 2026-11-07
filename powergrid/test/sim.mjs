import assert from 'node:assert/strict';
import * as E from '../engine.js';
import {MAPS} from '../maps.js';
let count=0,longest=0;
for(const map of ['usa','germany','india'])for(let n=2;n<=6;n++)for(let seed=0;seed<8;seed++){
 const G=E.newGame(Array.from({length:n},(_,i)=>({id:`p${i}`,name:`Player ${i}`})),{map});let moves=0;
 while(G.phase!=='gameOver'&&moves<6000){
  const pid=E.waitingOn(G)[0],a=E.smartAction(G,pid);try{E.act(G,pid,a);}catch(e){console.error(map,n,G.round,G.phase,pid,a);throw e;}
  for(const p of G.players){assert(p.money>=0);assert(E.CONFIG[n].limit+(G.discard?.pid===p.id?1:0)>=p.plants.length);assert(E.storage(p.plants,p.fuel));assert.equal(new Set(p.cities).size,p.cities.length);}
  for(const r of E.RESOURCES){assert(G.stock[r]>=0);assert(G.stock[r]+G.players.reduce((s,p)=>s+p.fuel[r],0)<=E.TOTAL[r]);}
  const all=[...G.deck,...G.market,...G.removed,...G.players.flatMap(p=>p.plants)].filter(x=>x!==99);assert.equal(new Set(all).size,42);assert.equal(all.length,42);
  for(const c of E.activeCities(G))assert(G.players.filter(p=>p.cities.includes(c.id)).length<=G.step);
  moves++;
 }
 assert.equal(G.phase,'gameOver',`${map}/${n} stalled round ${G.round}`);assert(G.winners.length);longest=Math.max(longest,G.round);count++;
}
console.log(`${count} full games passed on all three maps, 2–6 players; longest ${longest} rounds.`);
