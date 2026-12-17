import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
const base=process.argv[2]||'http://localhost:8765/risk/';
const contexts=[],pages=[],errors=[];
try{
 for(let i=0;i<3;i++){const c=await browser.newContext({viewport:{width:1366,height:768}});contexts.push(c);const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));pages.push(p);}
 const host=pages[0];await host.goto(base);await host.locator('#nm').fill('Risk QA host');await host.getByRole('button',{name:'Start a game',exact:true}).click();await host.locator('#link').waitFor({timeout:30000});const link=await host.locator('#link').innerText();
 for(let i=1;i<3;i++){await pages[i].goto(link);await pages[i].locator('#nm').fill('Risk QA '+i);await pages[i].getByRole('button',{name:'Join game',exact:true}).click();}
 await host.waitForFunction(()=>__risk.S.lobby?.players.length===3,{},{timeout:30000});await host.getByRole('button',{name:'Start game',exact:true}).click();
 for(const p of pages)await p.waitForFunction(()=>__risk.S.mode==='game');
 const ids=await Promise.all(pages.map(p=>p.evaluate(()=>__risk.S.me)));
 let defended=false;
 for(let i=0;i<180&&!defended;i++){
  const state=await host.evaluate(()=>({who:__risk.V().waiting[0],seq:__risk.S.view.seq,phase:__risk.S.view.phase}));
  const who=pages[ids.indexOf(state.who)];assert(who);
  // Real room messages; private state used only to drive these disposable QA seats.
  // Tables run on the referee server, so the client only has its own view: rebuild the bot's input from it (as e2e.py does).
  await who.evaluate(()=>{const T=__risk,v=T.V(),me=T.S.me;
   const G={v:2,owner:v.owner,armies:v.armies,cur:v.cur,phase:v.phase,pending:v.pending,pool:v.pool,battle:v.battle,placementStarted:v.placementStarted,bonusUsed:v.bonusUsed,setupLeft:v.setupLeft,
    players:v.players.map(p=>({id:p.id})),status:Object.fromEntries(v.players.map(p=>[p.id,p.status])),hands:Object.fromEntries(v.players.map(p=>[p.id,p.id===me?v.hand.map(h=>h.id):[]]))};
   let a=T.E.botAction(G,me);if(a?.type==='place'&&!['setup','neutral'].includes(v.phase))a={...a,n:v.pool};if(a?.type==='move')a={type:'move',n:v.pending.max};T.room.act(a);});
  for(const p of pages)await p.waitForFunction(seq=>__risk.S.view.seq>seq,state.seq,{timeout:15000});
  defended=state.phase==='defend';
 }
 assert(defended,'A defender must complete a battle through their own device');
 const snap=await Promise.all(pages.map(p=>p.evaluate(()=>{const v=__risk.S.view;return{seq:v.seq,owner:v.owner,armies:v.armies,phase:v.phase,roll:v.roll};})));assert.deepEqual(snap[0],snap[1]);assert.deepEqual(snap[0],snap[2]);
 console.log('Three online clients synchronized setup, reinforcement, attacker selection and defender dice;',snap[0].seq,'actions.');
 await host.close();await pages[1].waitForFunction(()=>__risk.room.isHost||__risk.S.lobby.hostId!==__risk.S.lobby.players[0].id,{},{timeout:25000});
 const flags=await Promise.all(pages.slice(1).map(p=>p.evaluate(()=>__risk.room.isHost)));assert.equal(flags.filter(Boolean).length,1);
 const rejoin=await contexts[0].newPage();await rejoin.goto(link);await rejoin.waitForFunction(()=>__risk.S.mode==='game',{},{timeout:30000});assert((await rejoin.evaluate(()=>__risk.S.view.seq))>=snap[0].seq);
 console.log('Host failover and saved-room rejoin passed.');assert.deepEqual(errors,[]);
}finally{await browser.close();}
