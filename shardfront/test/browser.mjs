import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
const base=process.argv[2]||'http://127.0.0.1:8780/shardfront/';
try{for(const viewport of [{width:1366,height:768},{width:1920,height:1080},{width:390,height:844}]){
 const p=await browser.newPage({viewport}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base);await p.waitForFunction(()=>window.__shard?.E);
 await p.evaluate(()=>{
  const T=__shard;window.G=T.E.newGame(Array.from({length:3},(_,i)=>({id:'p'+i,name:['Alex','Sam','Robin'][i]})));
  window.paint=()=>{T.S.me=T.E.waitingOn(G)[0]||G.players[0].id;T.S.mode='game';T.S.view=T.E.viewFor(G,T.S.me);T.cfg.onView(T.S.view,null,T);T.render();};
  T.room.act=a=>{T.E.act(G,T.S.me,a);paint();};paint();
 });
 await p.locator('#pv0 circle').first().click();assert.equal(await p.evaluate(()=>G.armies[0]),1);
 await p.evaluate(()=>{while(['claim','setup','neutral'].includes(G.phase)){const id=__shard.E.waitingOn(G)[0];__shard.E.act(G,id,__shard.E.botAction(G,id));}G.cur=0;G.phase='reinforce';G.pool=3;G.owner[0]=0;G.owner[1]=1;G.armies[0]=8;G.armies[1]=2;G.hands.p0=[0,1,2,3,4];paint();});
 for(const c of [0,1,2])await p.locator(`[data-act=card][data-card="${c}"]`).click();
 await p.locator('[data-act=trade]').click();assert.equal(await p.evaluate(()=>G.hands.p0.length),2);
 await p.locator('[data-act=amt][data-v=all]').click();await p.locator('#pv0 circle').first().click();assert.equal(await p.evaluate(()=>G.phase),'attack');
 await p.locator('#pv0 circle').first().click();await p.locator('#pv1 circle').first().click();await p.locator('[data-act=roll][data-dice="1"]').click();assert.equal(await p.evaluate(()=>G.phase),'defend');
 await p.locator('[data-act=defend][data-dice="1"]').click();assert.equal(await p.evaluate(()=>G.roll.A.length),1);assert.equal(await p.evaluate(()=>G.roll.D.length),1);
 await p.screenshot({path:`/tmp/risk-${viewport.width}.png`,fullPage:true});
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 console.log(viewport,'claim, setup, select/trade cards, reinforce, attack and defense dice, layout passed');await p.close();
}}finally{await browser.close();}
