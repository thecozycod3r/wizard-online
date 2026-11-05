import{chromium}from'playwright';
import assert from'node:assert/strict';
const browser=await chromium.launch({headless:true});
const base=process.argv[2]||'http://127.0.0.1:8774/powergrid/';
const contexts=[],pages=[],errors=[];
try{
 for(let i=0;i<3;i++){const c=await browser.newContext({viewport:{width:1366,height:768}});contexts.push(c);const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));pages.push(p);}
 const host=pages[0];await host.goto(base);await host.locator('#nm').fill('Grid QA host');await host.getByRole('button',{name:'Start a game',exact:true}).click();await host.locator('#link').waitFor({timeout:30000});const link=await host.locator('#link').innerText();
 for(let i=1;i<3;i++){await pages[i].goto(link);await pages[i].locator('#nm').fill('Grid QA '+i);await pages[i].getByRole('button',{name:'Join game',exact:true}).click();}
 await host.waitForFunction(()=>__powergrid.S.lobby?.players.length===3,{},{timeout:30000});
 await host.locator('[data-k=map][data-v=germany]').click();
 for(const p of pages)await p.waitForFunction(()=>__powergrid.S.lobby?.settings.map==='germany');
 await host.getByRole('button',{name:'Start game',exact:true}).click();
 for(const p of pages)await p.waitForFunction(()=>__powergrid.S.mode==='game');
 for(let i=0;i<8;i++){
  const state=await pages[1].evaluate(()=>({turn:__powergrid.S.view.turn,seq:__powergrid.S.view.seq}));
  const who=[];for(const p of pages)if(await p.evaluate(id=>__powergrid.S.me===id,state.turn))who.push(p);
  assert.equal(who.length,1);await who[0].evaluate(()=>{const T=__powergrid;T.room.act(T.E.smartAction(T.S.view,T.S.me));});
  for(const p of pages)await p.waitForFunction(seq=>__powergrid.S.view.seq>seq,state.seq);
 }
 const snapshots=await Promise.all(pages.map(p=>p.evaluate(()=>{const v=__powergrid.S.view;return{seq:v.seq,phase:v.phase,plants:v.players.map(p=>p.plants),cities:v.players.map(p=>p.cities)}})));assert.deepEqual(snapshots[0],snapshots[1]);assert.deepEqual(snapshots[0],snapshots[2]);
 console.log('Three independent browser contexts joined; settings and 8 real network actions synchronized.');
 const seq=snapshots[0].seq;
 await pages[0].close();await pages[1].waitForFunction(()=>__powergrid.room.isHost||__powergrid.S.lobby.hostId!==__powergrid.S.lobby.players[0].id,{},{timeout:25000});
 const hostFlags=await Promise.all(pages.slice(1).map(p=>p.evaluate(()=>__powergrid.room.isHost)));assert.equal(hostFlags.filter(Boolean).length,1);
 assert((await pages[1].evaluate(()=>__powergrid.S.view.seq))>=seq);
 const rejoin=await contexts[0].newPage();await rejoin.goto(link);await rejoin.waitForFunction(()=>__powergrid.S.mode==='game',{},{timeout:30000});assert((await rejoin.evaluate(()=>__powergrid.S.view.seq))>=seq);
 console.log('Host failover elected one replacement host; original host rejoined the preserved game.');assert.deepEqual(errors,[]);
}finally{await browser.close();}
