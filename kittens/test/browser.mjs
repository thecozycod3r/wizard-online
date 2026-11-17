import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.argv[2]||'http://127.0.0.1:8775/kittens/';
const browser=await chromium.launch({headless:true});
const errors=[];
try{
for(const viewport of [{width:1366,height:768},{width:390,height:844},{width:320,height:568}]){
 const page=await browser.newPage({viewport});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await page.waitForFunction(()=>window.__kittens?.E);
 await page.screenshot({path:`/tmp/kittens-landing-${viewport.width}.png`,fullPage:true});
 await page.evaluate(()=>{
  const T=window.__kittens;window.G=T.E.newGame(Array.from({length:4},(_,i)=>({id:'p'+i,name:['Dhruv','Ananya','Sam','Maya'][i]})),{imploding:1,streaking:1,barking:1,zombie:1,creepy:1,aggro:1});
  window.viewer='p0';window.paint=()=>{const v=T.E.viewFor(G,viewer);T.S.me=viewer;T.S.mode='game';T.S.view=v;T.cfg.onView(v);T.render();};
  T.room.act=a=>{T.E.act(G,viewer,a);paint();};
  window.fixture=choice=>{G.phase='choice';G.choice=choice;G.pending=null;G.seq++;paint();};
  window.make=(type,i)=>({type,uid:'test-'+i});paint();
 });
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.screenshot({path:`/tmp/kittens-game-${viewport.width}.png`,fullPage:true});
 // Tap a survival card: its text shows in the hand bar, no Play button (it can't be played), clear deselects.
 await page.locator('[data-act=card]').first().click();assert.match(await page.locator('.pick-info').innerText(),/./);assert.equal(await page.locator('[data-act=prepare]').count(),0);await page.locator('[data-act=clear]').click();assert.equal(await page.locator('.kit-card.chosen').count(),0);
 const fixture=async choice=>page.evaluate(c=>fixture(c),choice);
 await fixture({kind:'future',actor:'p0',cards:await page.evaluate(()=>G.deck.slice(0,3)),reorder:true});
 await page.locator('[data-act=reorder][data-index="0"][data-step="1"]').click();await page.locator('[data-act=future-done]').click();assert.equal(await page.evaluate(()=>G.phase),'action');
 await fixture({kind:'insert',actor:'p0',card:{type:'exploding_kitten',uid:'insert-test'},cards:[{type:'exploding_kitten',uid:'insert-test'}],maxIndex:await page.evaluate(()=>G.deck.length),reason:'defuse'});
 await page.locator('#insert-index').evaluate(r=>{r.value=2;r.dispatchEvent(new Event('input'));});await page.locator('[data-act=insert]').click();assert.equal(await page.evaluate(()=>G.deck[2].uid),'insert-test');
 await fixture({kind:'bottom',actor:'p0',cards:await page.evaluate(()=>G.deck.slice(-1)),index:await page.evaluate(()=>G.deck.length-1)});await page.locator('[data-act=keep][data-value="1"]').click();assert.equal(await page.evaluate(()=>G.phase),'action');
 // Put a known safe card on top to avoid making this UI check probabilistic.
 await page.evaluate(()=>G.deck.unshift(make('skip','draw')));
 await fixture({kind:'draw_anywhere',actor:'p0',maxIndex:await page.evaluate(()=>G.deck.length-1)});await page.locator('#draw-index').evaluate(r=>{r.value=0;r.dispatchEvent(new Event('input'));});await page.locator('[data-act=choose-index]').click();
 await page.evaluate(()=>{G.players[0].hand=[make('defuse',0),make('zombie_kitten',1)];G.players[2].alive=false;});
 await fixture({kind:'survive',actor:'p0',card:{type:'exploding_kitten',uid:'survive-test'},cards:[{type:'exploding_kitten',uid:'survive-test'}],deadTargets:['p2']});await page.locator('[data-act=survive-card][data-card="test-1"]').click();assert.equal(await page.evaluate(()=>G.players[2].alive),true);await page.locator('[data-act=insert]').click();
 await fixture({kind:'armageddon',actor:'p0',target:'p1',stage:'offer'});await page.locator('[data-act=armageddon-offer][data-value="1"]').click();await page.evaluate(()=>{viewer='p1';G.seq++;paint();});await page.locator('[data-act=armageddon-pick][data-value="1"]').click();assert.equal(await page.evaluate(()=>G.players[1].hand.some(c=>c.type==='godcat')),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 console.log(`${viewport.width}×${viewport.height}: layout, card hint, future order, insertion, bottom, indexed draw, revival, Armageddon passed.`);await page.close();
}
assert.deepEqual(errors,[]);
}finally{await browser.close();}
