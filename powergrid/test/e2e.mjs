// One full Power Grid game (India) to game over: three separate browser contexts in one real online room,
// every move made by clicking the real controls. node powergrid/test/e2e.mjs [base_url]
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.argv[2]||'http://localhost:8765/powergrid/';
const VIEWPORTS=[{width:1440,height:900},{width:1280,height:720},{width:1920,height:1080}];
const browser=await chromium.launch({headless:true});
const pages=[],errors=[],names=['Host 1440','Guest 1280','Guest 1920'];
let rnd=7;const rand=()=>((rnd=(rnd*48271)%2147483647)/2147483647);
const count={};const tally=k=>count[k]=(count[k]||0)+1;
const overflow=async(p,label)=>{const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(o<=0,`${label}: horizontal overflow ${o}px`);};
try{
 for(let i=0;i<3;i++){const c=await browser.newContext({viewport:VIEWPORTS[i]});const p=await c.newPage();p.on('pageerror',e=>errors.push(`${names[i]}: ${e.message}`));pages.push(p);}
 const host=pages[0];await host.goto(base);await host.locator('#nm').fill(names[0]);await host.getByRole('button',{name:'Start a game',exact:true}).click();
 await host.locator('#link').waitFor({timeout:30000});const link=await host.locator('#link').innerText();
 for(let i=1;i<3;i++){await pages[i].goto(link);await pages[i].locator('#nm').fill(names[i]);await pages[i].getByRole('button',{name:'Join game',exact:true}).click();}
 await host.waitForFunction(()=>__powergrid.S.lobby?.players.length===3,{},{timeout:30000});
 await host.locator('[data-k=map][data-v=india]').click();
 for(const p of pages)await p.waitForFunction(()=>__powergrid.S.lobby?.settings.map==='india');
 await host.getByRole('button',{name:'Start game',exact:true}).click();
 for(const p of pages)await p.waitForFunction(()=>__powergrid.S.mode==='game'&&__powergrid.V()?.map==='india',{},{timeout:30000});
 for(const p of pages){await p.evaluate(()=>document.querySelector('.fx-welcome')?.remove());}
 let moves=0,lastPhase='';
 while(moves<5000){
  const st=await host.evaluate(()=>{const v=__powergrid.V();return {phase:v.phase,turn:v.turn,seq:v.seq,round:v.round,step:v.step};});
  if(st.phase==='gameOver')break;
  const key=`${st.round}:${st.phase}`;if(key!==lastPhase){lastPhase=key;for(let i=0;i<3;i++)await overflow(pages[i],`${names[i]} r${st.round} ${st.phase}`);}
  let me=-1;for(let i=0;i<3;i++)if(await pages[i].evaluate(t=>__powergrid.S.me===t&&__powergrid.V().waiting.includes(t),st.turn))me=i;
  if(me<0){await host.waitForTimeout(200);continue;}
  const p=pages[me];await p.evaluate(()=>document.querySelector('.fx-welcome')?.remove());
  const info=await p.evaluate(()=>{const T=__powergrid,v=T.V(),pl=v.players[v.me];return {a:T.E.smartAction(v,T.S.me),auction:v.auction,money:pl.money,seq:v.seq,discard:!!v.discard};});
  const a=info.a;assert(a,`no action for ${names[me]} at seq ${st.seq}`);
  const click=async sel=>{const l=p.locator(sel).first();await l.waitFor({state:'visible',timeout:10000});assert(await l.isEnabled(),`${names[me]}: ${sel} is disabled for ${JSON.stringify(a)}`);await l.click();};
  if(a.type==='pass'&&info.auction&&info.auction.bid+1<=Math.min(info.money,info.auction.plant+12)&&rand()<.35){
   await p.locator('#bid').fill(String(info.auction.bid+1));await click('[data-act=bid]');tally('bid');
  }else if(a.type==='auction'){await click(`[data-act=select-plant][data-id="${a.plant}"]`);await click('[data-act=auction]');tally('auction');}
  else if(a.type==='pass'){await click('[data-act=pass]');tally(info.auction?'pass-bid':'skip-round');}
  else if(a.type==='buy'){await click(`[data-act=buy][data-r="${a.resource}"]`);tally('buy');}
  else if(a.type==='build'){await click(`[data-act=city][data-id="${a.city}"]`);await click('[data-act=build]');tally('build');}
  else if(a.type==='power'){
   if(rand()<.3){const own=p.locator('.owned [data-act=run-select]');if(await own.count()){await own.first().click();tally('toggle-plant');}}
   await click('[data-act=run-best]');await click('[data-act=power]');tally('power');
  }else if(a.type==='discard'){await click(`[data-act=scrap-select][data-id="${a.plant}"]`);await click('[data-act=keep-max]');await click('[data-act=scrap-confirm]');tally('scrap');}
  else if(a.type==='done'){await click('[data-act=done]');tally('done');}
  else throw new Error('unhandled action '+JSON.stringify(a));
  for(const q of pages)await q.waitForFunction(s=>__powergrid.V().seq>s,info.seq,{timeout:20000});
  moves++;if(moves%100===0)console.log(`${moves} moves, round ${st.round}, step ${st.step}`);
 }
 for(const q of pages)await q.waitForFunction(()=>__powergrid.V().phase==='gameOver',{},{timeout:20000});
 const results=await Promise.all(pages.map(q=>q.evaluate(()=>{const v=__powergrid.V();return {winners:v.winners,round:v.round,players:v.players.map(p=>({name:p.name,cities:p.cities.length,powered:p.powered,money:p.money,plants:p.plants})),heading:document.querySelector('.action-panel h2')?.textContent};})));
 assert.deepEqual(results[1],results[0]);assert.deepEqual(results[2],results[0]);
 for(let i=0;i<3;i++){await overflow(pages[i],`${names[i]} game over`);await pages[i].screenshot({path:`/tmp/powergrid-e2e-${VIEWPORTS[i].width}.png`});}
 assert.deepEqual(errors,[]);
 console.log(`Full game over after ${moves} clicked moves, ${results[0].round} rounds:`,JSON.stringify(count));
 console.log('Winner:',results[0].heading,'·',results[0].players.map(p=>`${p.name} ${p.cities}c/${p.powered}p/${p.money}E`).join(' · '));
 console.log('All three screens show the same game-over result; no page errors; no horizontal overflow.');
}finally{await browser.close();}
