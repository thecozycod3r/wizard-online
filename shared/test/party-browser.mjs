import { chromium } from 'playwright';
import assert from 'node:assert/strict';
// Local engine fixtures exercise the real rendering and click handlers without networking.
const BASE=process.argv[2]||'http://127.0.0.1:8877';
const browser=await chromium.launch({headless:true});
const errors=[];
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
page.on('pageerror',e=>errors.push(e.message));
async function fixture(game,n=4){
 await page.goto(`${BASE}/${game}/`);
 await page.waitForFunction(g=>!!window[g==='spyfall'?'__spy':'__kat'],game);
 await page.evaluate(async({game,n})=>{
  const c=window[game==='spyfall'?'__spy':'__kat'];const E=await import(`/${game}/engine.js`);
  window.testEngine=E;window.testGame=E.newGame(Array.from({length:n},(_,i)=>({id:`p${i}`,name:['Ananya','Dhruv','Meera','Kabir','Priya','Arjun','Nisha','Rohan','Tara','Dev'][i]})));
  window.testCtx=c;
  window.refresh=(pid='p0')=>{const prev=c.S.view;Object.assign(c.S,{mode:'game',me:pid,net:true,view:E.viewFor(window.testGame,pid)});c.cfg.onView?.(c.S.view,prev,c);c.render();};
  c.room.act=a=>{E.act(window.testGame,c.S.me,a);window.refresh(c.S.me);};window.refresh();
 },{game,n});
}
try{
 await fixture('spyfall',6);
 await page.screenshot({path:'/tmp/spyfall-mobile.png',fullPage:true});
 await page.locator('[data-act="peek"]').click();
 assert(await page.locator('.secret.open').count());
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
 assert(await page.locator('.secret.closed').count());
 await page.locator('[data-act="accuse-open"]').click();
 await page.locator('[data-act="accuse"]').first().click();
 assert.equal(await page.evaluate(()=>testGame.phase),'play');
 await page.locator('[data-act="accuse-confirm"]').click();
 assert.equal(await page.evaluate(()=>testGame.phase),'vote');
 await fixture('spyfall',10);
 await page.locator('[data-act="cross"]').first().click();
 await page.locator('[data-act="filter-locations"]').click();
 await page.waitForFunction(()=>document.querySelectorAll('.dossier .lc').length===29);
 assert.equal(await page.locator('.dossier .lc').count(),29);
 await page.locator('[data-act="reset-locations"]').click();
 await page.waitForFunction(()=>document.querySelectorAll('.dossier .lc').length===30);
 await page.locator('[data-act="peek"]').click();
 await page.waitForTimeout(8200);
 assert(await page.locator('.secret.closed').count());
 await fixture('katootsie',4);
 await page.locator('[data-act="reveal"]').click();
 await page.screenshot({path:'/tmp/katootsie-mobile.png',fullPage:true});
 let answer=await page.evaluate(()=>testGame.letter+'word');
 await page.locator('[data-act="buzz"]').click();
 await page.locator('#answer').fill(answer);
 await page.locator('[data-act="claim"]').click();
 assert.equal(await page.evaluate(()=>testGame.phase),'review');
 await page.evaluate(()=>refresh('p1'));
 await page.locator('[data-act="accept"]').click();
 assert.equal(await page.evaluate(()=>testGame.scores.p0),1);
 await page.locator('[data-act="next"]').click();
 await page.locator('[data-act="reveal"]').click();
 await page.locator('[data-act="bet"]').click();
 assert(await page.locator('#countdown').count());
 await page.evaluate(()=>refresh('p0'));
 answer=await page.evaluate(()=>testGame.letter+'different');
 await page.locator('[data-act="buzz"]').click();
 await page.locator('#answer').fill(answer);
 await page.locator('[data-act="claim"]').click();
 await page.evaluate(()=>refresh('p2'));
 await page.locator('[data-act="accept"]').click();
 assert.equal(await page.evaluate(()=>testGame.debts.length),1);
 for(const game of ['spyfall','katootsie'])for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:width===320?568:900});await fixture(game,10);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${game} overflow ${width}`);
  const dock=await page.locator('.dock').boundingBox();assert(dock.y+dock.height<=await page.evaluate(()=>innerHeight)+1,`${game} dock off screen`);
  if(width===1280)await page.screenshot({path:`/tmp/${game}-desktop.png`});
 }
 assert.deepEqual(errors,[]);console.log('PASS: Spyfall privacy, accusation confirmation, notebook; Katootsie answer review, bet and IOU; 320–1280px layouts; no browser errors.');
}finally{await browser.close();}
