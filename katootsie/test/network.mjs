import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const BASE=process.argv[2]||'http://127.0.0.1:8877';
const browser=await chromium.launch({headless:true});
try{
 const c1=await browser.newContext({viewport:{width:390,height:844}}),c2=await browser.newContext({viewport:{width:390,height:844}});
 const host=await c1.newPage(),guest=await c2.newPage();
 const errors=[];for(const p of [host,guest])p.on('pageerror',e=>errors.push(e.message));
 await host.goto(`${BASE}/katootsie/`);
 await host.locator('#nm').fill('Network Host');await host.locator('button[type=submit]').click();
 await host.locator('#link').waitFor({timeout:25000});
 const link=await host.locator('#link').textContent();
 await guest.goto(link);await guest.locator('#nm').fill('Network Guest');await guest.locator('button[type=submit]').click();
 await host.waitForFunction(()=>__kat.S.lobby?.players.length===2);
 await host.locator('[data-act=start]').click();
 for(const p of [host,guest]){await p.waitForFunction(()=>__kat.V()?.phase==='ready');await p.waitForTimeout(5500);}
 await host.locator('[data-act=reveal]').click();await guest.waitForFunction(()=>__kat.V()?.phase==='race');
 const letter=await host.evaluate(()=>__kat.V().letter);assert.equal(await guest.evaluate(()=>__kat.V().letter),letter);
 await guest.locator('[data-act=buzz]').click();await guest.locator('#answer').fill(letter+'word');await guest.locator('[data-act=claim]').click();
 await host.waitForFunction(()=>__kat.V()?.phase==='review');await host.locator('[data-act=accept]').click();
 await guest.waitForFunction(()=>__kat.V()?.phase==='scored');
 assert.equal(await guest.evaluate(()=>__kat.V().players.find(p=>p.id===__kat.S.me).score),1);
 await host.locator('[data-act=next]').click();await host.locator('[data-act=reveal]').click();
 await host.locator('[data-act=bet]').click();await guest.waitForFunction(()=>!!__kat.V()?.caller);
 await guest.waitForFunction(()=>__kat.V()?.phase==='scored',{},{timeout:15000});
 assert.equal(await host.evaluate(()=>__kat.V().players.find(p=>p.id===__kat.S.me).score),1);
 assert.deepEqual(errors,[]);console.log('PASS: two isolated browser clients create/join/start; synchronized letter; answer accepted remotely; automatic 10-second bet award.');
}finally{await browser.close();}
