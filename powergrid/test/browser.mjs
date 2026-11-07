import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
const base=process.argv[2]||'http://127.0.0.1:8774/powergrid/';
for(const map of ['usa','germany','india'])for(const viewport of [{width:1366,height:768},{width:1920,height:1080},{width:390,height:844}]){
 const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await page.waitForFunction(()=>window.__powergrid?.E);
 await page.evaluate(map=>{
  const T=window.__powergrid;window.G=T.E.newGame(Array.from({length:4},(_,i)=>({id:'p'+i,name:['Dhruv','Ananya','Sam','Maya'][i]})),{map});
  window.paint=()=>{T.S.me=G.turn;T.S.mode='game';T.S.view=T.E.viewFor(G,G.turn);T.cfg.onView(T.S.view,null,T);T.render();};
  T.room.act=a=>{T.E.act(G,G.turn,a);paint();};paint();
 },map);
 await page.locator('[data-act=select-plant][data-id="3"]').click();await page.locator('[data-act=auction]').click();
 assert.equal(await page.evaluate(()=>G.auction.plant),3);
 await page.locator('[data-act=pass]').click();
 await page.evaluate(()=>{while(G.phase==='auction'){const E=__powergrid.E;E.act(G,G.turn,E.smartAction(G,G.turn));}paint();});
 assert.equal(await page.evaluate(()=>G.phase),'resources');
 const buy=page.locator('[data-act=buy]:enabled').first();if(await buy.count())await buy.click();
 await page.evaluate(()=>{while(G.phase==='resources'){const E=__powergrid.E;E.act(G,G.turn,E.smartAction(G,G.turn));}paint();});
 const city=await page.evaluate(()=>__powergrid.E.activeCities(G).find(c=>!__powergrid.E.buildQuote(G,G.turn,c.id).error).id);
 await page.locator(`[data-act=city][data-id="${city}"]`).click();await page.locator('[data-act=build]').click();
 assert.equal(await page.evaluate(()=>G.players.find(p=>p.id===G.turn).cities.length),1);
 await page.screenshot({path:`/tmp/powergrid-${map}-${viewport.width}.png`,fullPage:true});
 await page.evaluate(()=>{while(G.phase==='building'){const E=__powergrid.E;E.act(G,G.turn,E.smartAction(G,G.turn));}paint();});
 await page.locator('[data-act=run-best]').click();await page.locator('[data-act=power]').click();
 await page.locator('[data-act=inspect]').first().click();assert.equal(await page.locator('[role=dialog]').count(),1);await page.locator('[data-act=inspect-close]').click();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 console.log(map,viewport,'auction, pass, resource purchase, city build, production, company inspection passed');await page.close();
}
await browser.close();
