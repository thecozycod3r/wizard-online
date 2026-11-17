import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
const base=process.argv[2]||'http://127.0.0.1:8775/azul/';
try{for(const viewport of [{width:1440,height:900},{width:1024,height:768},{width:390,height:844},{width:320,height:568}]){
 const page=await browser.newPage({viewport}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base);await page.waitForFunction(()=>window.__azul?.E);
 await page.screenshot({path:`/tmp/azul-landing-${viewport.width}.png`,fullPage:true});
 await page.evaluate(()=>{const T=__azul;window.G=T.E.newGame(Array.from({length:4},(_,i)=>({id:'p'+i,name:['Dhruv','Ananya','Sam','Maya'][i]})));window.paint=()=>{T.S.me=G.turn;T.S.mode='game';T.S.view=T.E.viewFor(G,G.turn);T.cfg.onView(T.S.view,null,T);T.render();};T.room.act=a=>{T.E.act(G,G.turn,a);paint();};paint();});
 await page.screenshot({path:`/tmp/azul-board-${viewport.width}.png`,fullPage:true});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.equal(await page.evaluate(()=>document.querySelector('.scroll').scrollWidth>document.querySelector('.scroll').clientWidth),false);
 for(let i=0;i<6;i++){await page.locator('[data-act=select]:enabled').first().click();await page.locator('.floor.valid').waitFor();await page.locator('[data-act=cancel]').click();await page.waitForFunction(()=>!document.querySelector('.pattern.valid'));await page.locator('[data-act=select]:enabled').first().click();const lines=page.locator('.pattern.valid');if(await lines.count())await lines.first().click();else await page.locator('.floor.valid').click();}
 await page.evaluate(()=>{while(G.phase==='draft')__azul.E.act(G,G.turn,__azul.E.smartAction(G,G.turn));paint();});await page.locator('.round-summary').waitFor();await page.locator('[data-act=next]').click();assert.equal(await page.evaluate(()=>G.round),2);
 await page.evaluate(()=>{let k=0;while(G.phase!=='gameOver'&&k++<1000)__azul.E.act(G,G.turn,__azul.E.smartAction(G,G.turn));paint();});await page.locator('[data-act=over]').click();await page.getByRole('dialog',{name:'Game over',exact:true}).waitFor();assert.deepEqual(errors,[]);console.log('Passed',viewport,'draft selection/cancel/place, scoring, next round and game-over UI');await page.close();
}}finally{await browser.close();}
