// Smoke commentary against real redacted views from every engine, with no state mutation.
import assert from 'node:assert/strict';
import {GAMES} from '../games.js';
import {lineFor} from '../banter.js';
for (const game of GAMES) {
 const folder=['unoflip','nomercy'].includes(game.path)?'uno':game.path;
 const E=await import(`../../${folder}/engine.js`);
 const players=Array.from({length:Math.max(game.min,3)},(_,i)=>({id:`p${i}`,name:`P${i}`}));
 const G=E.newGame(players,{variant:game.path==='nomercy'?'mercy':'flip',rounds:3,timer:0});
 if(game.path==='codenames')E.act(G,players[0].id,{type:'begin'});
 let prev=players.map(p=>structuredClone(E.viewFor(G,p.id))),lines=0,moves=0;
 for(;moves<350&&G.phase!=='gameOver';moves++){
  const pause=E.pause?.(G);
  let pid=E.waitingOn(G)[0],action=pause?.action;
  if(!action&&game.path==='wizard'&&G.phase==='trickShow')action={type:'resolve'};
  if(!action&&game.path==='wizard'&&G.phase==='roundEnd')action={type:'nextRound'};
  if(!action&&pid)action=(E.botAction||E.smartAction||E.autoAction)(G,pid,...(game.path==='codenames'?[players.map(p=>p.id)]:[]));
  if(!action)break;
  if(game.path==='spyfall'&&action.type==='timeup')G.R.deadline=0;
  E.act(G,pause?.pid??pid??players[0].id,action);
  const snapshot=JSON.stringify(G),views=players.map(p=>structuredClone(E.viewFor(G,p.id)));
  const replies=views.map((v,i)=>lineFor(game.path,v,prev[i]));
  assert.equal(JSON.stringify(G),snapshot,`${game.path} commentary changed engine state`);
  assert.ok(replies.every(r=>r===replies[0]),`${game.path} players saw different banter`);
  if(replies[0])lines++;
  prev=views;
 }
 assert.ok(moves>0,`${game.path} did not play`);
 console.log(`${game.path}: ${moves} moves, ${lines} reactions, identical across seats`);
}
