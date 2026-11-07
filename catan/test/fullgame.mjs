// Whole games to a winner in every table mode, with payout and card-count audits.
import * as E from '../engine.js';
import {step,stats,players} from './autoplay.js';
for(const [name,s] of [['base',{}],['seafarers',{sea:1}],['cities',{raiders:1}]])for(const n of [3,4,5,6]){
 let done=0,acts=0,rolls=0,owed=0,bad=[],stuck=0,vp=[];
 for(let seed=1;seed<=3;seed++){const G=E.newGame(players(n),{seed,...s}),S=stats(E,G);
  if(!!G.sea!==!!s.sea||!!G.raiders!==!!s.raiders)throw new Error('mode mismatch');
  let i=0;while(G.phase!=='gameOver'&&i++<5000)step(E,G,S);
  if(G.phase==='gameOver'){done++;vp.push(G.round);}else stuck++;
  acts+=S.actions;rolls+=S.rolls;owed+=S.owed;bad.push(...S.bad);}
 console.log(name.padEnd(10),n+'p','finished',done,'stuck',stuck,'avgRounds',Math.round(vp.reduce((a,b)=>a+b,0)/(vp.length||1)),'rolls',rolls,'owed',owed,'bad',bad.length,bad[0]||'');
 if(bad.length||stuck)process.exitCode=1;
}
const both=E.newGame(players(4),{seed:1,sea:1,raiders:1});
console.log('both on → sea',both.sea,'raiders',both.raiders);
