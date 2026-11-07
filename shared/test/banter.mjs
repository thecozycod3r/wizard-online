import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventFor, lineFor, LINES } from '../banter.js';
import { GAMES, gameForCode } from '../games.js';
const before = {gameId:'test',seq:1,phase:'play',last:null};
const view = last => ({...before, seq:2,last});
const examples = {
 avalon:[{kind:'quest',success:false},'avalon.fail'],
 lodestone:[{type:'reserve'},'lodestone.reserve'],
 marvels:[{kind:'turn',plays:[{how:'stage'}]},'marvels.stage'],
 incan:[{kind:'turn',cards:[{disaster:{}}]},'incan.disaster'],
 unoflip:[{kind:'play',flipped:'dark'},'uno.flip'],
 nomercy:[{kind:'play',pend:20},'uno.stack'],
 skullking:[{kind:'trick',winner:'a',trick:[{pid:'a',id:'mer1'},{pid:'b',id:'sk'}]},'skullking.mermaid'],
 nimmt:[{kind:'place',steps:[{took:[1,2]}]},'nimmt.take'],
 coup:[{kind:'challenge',items:[{k:'challenge',proved:false}]},'coup.bluff'],
 bluff:[{kind:'play',count:3,left:2},'bluff.play'],
 show:[{kind:'turn',cards:[1,2,3]},'show.match'],
 spyfall:[{kind:'roundOver',outcome:{winner:'spy'}},'spyfall.spy'],
 risk:[{kind:'battle',won:true},'risk.capture'],
 catan:[{kind:'roll',dice:[3,4]},'catan.seven'],
 powergrid:[{kind:'move',text:'Player powered 3 cities and earned 44 Elektro.'},'powergrid.power'],
 codenames:[{kind:'guess',team:'red',color:'blue'},'codenames.enemy'],
 kingscup:[{kind:'draw',rule:{name:'Waterfall'}},'kingscup.draw'],
 ridebus:[{kind:'ride',restart:true},'ridebus.restart'],
};
for(const [game,[last,event]] of Object.entries(examples)) test(`${game}: public event produces contextual banter`,()=>{
 assert.equal(eventFor(game,view(last),before),event);
 assert.ok(LINES[event].includes(lineFor(game,view(last),before)));
 assert.equal(lineFor(game,view(last),before),lineFor(game,{...view(last),me:9}, {...before,me:9}));
});
const play=(pid,id)=>({pid,id});
const wiz=(plays,seq=2,phase='play')=>({...before,seq,phase,round:3,trickNo:1,trick:{plays},lastTrick:{plays}});
test('Wizard has no commentary, not even at game over',()=>{
 assert.equal(eventFor('wizard',wiz([play('a','blue-wizard'),play('b','sp-bomb')]),wiz([play('a','blue-wizard')],1)),null);
 assert.equal(eventFor('wizard',wiz([],2,'gameOver'),wiz([],1)),null);
 assert.ok(!Object.keys(LINES).some(k=>k.startsWith('wizard.')));
});
test('All 19 listed games have contextual event coverage',()=>{
 assert.equal(GAMES.length,19);
 for(const game of GAMES)assert.ok(game.path==='wizard'||examples[game.path],game.path);
});
test('No replay on join, same sequence, old retained event or new game',()=>{
 const v=view(examples.avalon[0]);
 assert.equal(eventFor('avalon',v,null),null);
 assert.equal(eventFor('avalon',v,v),null);
 assert.equal(eventFor('avalon',{...v,seq:3},v),null);
 assert.equal(eventFor('avalon',{...v,gameId:'new'},before),null);
});
test('Secret choices and unknown actions have no commentary',()=>{
 assert.equal(eventFor('avalon',view(null),{...before,hand:['secret']}),null);
 assert.equal(eventFor('coup',view({kind:'choose',items:[]}),before),null);
 assert.equal(eventFor('wizard',wiz([play('a','blue-5')]),wiz([],1)),null);
});
test('Risk keeps H codes and accepts legacy and new links',()=>{
 for(const code of ['H123','https://example.com/shardfront/?g=H123','https://example.com/risk/?g=H123'])assert.equal(gameForCode(code).game.path,'risk');
});
test('Each reaction has several distinct, nonempty alternatives',()=>{
 for(const [event,lines] of Object.entries(LINES)){assert.ok(lines.length>=3,event);assert.equal(new Set(lines).size,lines.length);for(const line of lines)assert.ok(line.length>0);}
});
